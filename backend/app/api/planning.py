"""One account workspace. Only the server can mint or replay source snapshots."""

from datetime import datetime, timedelta
from hashlib import sha256
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo
from fastapi import APIRouter, HTTPException

from app.api.forecast import read
from app.api.ledger import Owner
from app.api.privacy import require
from app.core.supabase_client import get_supabase_service_client
from app.forecast.dataset import panel
from app.forecast.service import predict
from app.ledger.service import account
from app.planning.engine import compare
from app.planning.model import Goal, Plan, Source, Record, Name, Result
from app.twin.engine import due

router = APIRouter(prefix="/v1/accounts/{account_id}/planning", tags=["Planning"])


class Run(Record):
    plan: Plan
    twin: int
    revision: int
    day: str


class Change(Record):
    action: Literal["goal", "save", "rename", "delete"]
    revision: int
    twin: int
    day: str
    request: UUID
    id: UUID
    name: Name | None = None
    goal: Goal | None = None
    plan: Plan | None = None


class Comparison(Record):
    source: Source
    plan: Plan
    results: list[Result]
    stale: bool = False
    calculated: datetime


def load(owner, account_id):
    aid = str(account_id)
    a = account(owner.db, aid)
    today = datetime.now(ZoneInfo(a["zone"])).date()
    s, single = read(owner, a, today)
    rows = (
        owner.db.table("account_plans")
        .select("*")
        .eq("id", aid)
        .eq("user_id", owner.id)
        .execute()
        .data
    )
    row = (
        rows[0]
        if rows
        else dict(revision=0, data=dict(goals={}, generation=0, history=[], saved={}))
    )
    return a, s, single, row


def stale(src, s, data):
    return (
        src["twin"] != s.revision
        or src["generation"] != data["generation"]
        or src["day"] != str(s.ends)
    )


def view(owner, ctx):
    a, s, single, row = ctx
    data = row["data"]
    require(owner.db, "financial")
    return dict(
        revision=row["revision"],
        twin=s.revision,
        ledger=s.ledger_revisions[a["id"]],
        day=s.ends,
        zone=a["zone"],
        currency=s.currency,
        scale=s.scale,
        opening=s.history[-1].closing,
        reserved=s.history[-1].reserved if single else None,
        goals=list(data["goals"].values()),
        history=data["history"],
        saved=[
            dict(
                id=k,
                name=v["name"],
                plan=v["plan"],
                summary=v["summary"],
                known=v["source"]["known"],
                stale=stale(v["source"], s, data),
            )
            for k, v in data["saved"].items()
        ],
    )


@router.get("")
def workspace(owner: Owner, account_id: UUID):
    return view(owner, load(owner, account_id))


def check(ctx, body):
    _, s, _, row = ctx
    if (
        body.twin != s.revision
        or body.revision != row["revision"]
        or body.day != str(s.ends)
    ):
        raise HTTPException(409, "Refresh the planning workspace.")


def snapshot(ctx, p):
    a, s, single, row = ctx
    data = row["data"]
    last = s.history[-1]
    if last.closing is None or abs(last.closing) > 10**15:
        raise HTTPException(422, "A supported account balance is required.")
    active = {
        e.entity: e.data
        for e in sorted(s.events, key=lambda x: (x.effective, x.id))
        if e.kind == "commitment" and e.effective <= s.ends
    }
    warnings = list(s.quality["reasons"])
    if (
        sum(v["funded"] for v in data["goals"].values() if not v["archived"])
        > last.closing
    ):
        warnings.append(
            "Recorded cash cannot cover earmarks. Review allocations before relying on goal progress."
        )
    dues = []
    if not single and (active or last.reserved):
        warnings.append(
            "Unassigned currency-wide commitments and reserves excluded. Enter your account share explicitly."
        )
    if single:
        for v in active.values():
            if v.archived:
                continue
            for i in range(1, p.horizon + 1):
                d = s.ends + timedelta(days=i)
                if due(v, d):
                    dues.append((d, v.label, v.minor))
            if len(dues) > 2048:
                raise HTTPException(422, "Reduce commitment load or horizon.")
    if sum(x[2] for x in dues) > 10**15 or last.reserved > 10**15:
        raise HTTPException(422, "Outside supported range.")
    history = ()
    model = None
    if p.samples:
        if p.horizon not in (7, 30):
            raise HTTPException(422, "Choose 7 or 30 days or turn off sampling.")
        f = predict(s, a["id"], p.horizon, p.assumptions.budget, single)
        if not f.bands or "balance" not in f.bands:
            raise HTTPException(
                422, " ".join(f.reasons) or "P06 requires a verified balance."
            )
        hist = panel(s, p.horizon, single)[0]
        history = tuple((int(x), int(y)) for x, y, _ in hist.targets())
        model = f.version
        warnings.extend(f.reasons)
    return Source(
        account=a["id"],
        currency=s.currency,
        zone=a["zone"],
        scale=s.scale,
        day=s.ends,
        known=s.known,
        ledger=s.ledger_revisions[a["id"]],
        twin=s.revision,
        generation=data["generation"],
        opening=last.closing,
        reserved=last.reserved if single else 0,
        dues=dues,
        goals=list(data["goals"].values()),
        history=history,
        model=model,
        warnings=warnings,
        postings=len(s.evidence),
    )


def execute(owner, src, p, outdated=False):
    try:
        results = compare(src, p)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None
    require(owner.db, "financial")
    return Comparison(
        source=src,
        plan=p,
        results=results,
        stale=outdated,
        calculated=datetime.now(ZoneInfo(src.zone)),
    )


@router.post("/compare")
def run(owner: Owner, account_id: UUID, body: Run) -> Comparison:
    ctx = load(owner, account_id)
    check(ctx, body)
    return execute(owner, snapshot(ctx, body.plan), body.plan)


@router.get("/saved/{item}")
def replay(owner: Owner, account_id: UUID, item: UUID) -> Comparison:
    _, s, _, row = load(owner, account_id)
    data = row["data"]
    v = data["saved"].get(str(item))
    if not v:
        raise HTTPException(404, "Unknown scenario.")
    return execute(
        owner,
        Source.model_validate(v["source"]),
        Plan.model_validate(v["plan"]),
        stale(v["source"], s, data),
    )


def update_goal(ctx, g):
    _, s, single, row = ctx
    data = row["data"]
    goals = data["goals"]
    key = str(g.id)
    old = goals.get(key, {})
    goals[key] = g.model_dump(mode="json")
    live = [v for v in goals.values() if not v["archived"]]
    if len(goals) > 32 or len({v["name"].casefold() for v in live}) != len(live):
        raise HTTPException(422, "Use unique active names and up to 32 goals.")
    last = s.history[-1]
    floor = max([last.reserved if single else 0] + [v["protected"] for v in live])
    # A higher protection floor also consumes otherwise unassigned liquidity.
    previous = {} if old.get("archived") else old
    increase = g.funded > previous.get("funded", 0) or g.protected > previous.get(
        "protected", 0
    )
    if (
        not g.archived
        and increase
        and (
            last.closing is None
            or sum(v["funded"] for v in live) + floor > last.closing
        )
    ):
        raise HTTPException(422, "Insufficient unallocated balance after protection.")
    data["generation"] += 1
    data["history"] = (
        data["history"] + [dict(day=str(s.ends), goal=goals[key], twin=s.revision)]
    )[-128:]


@router.put("")
def change(owner: Owner, account_id: UUID, body: Change):
    ctx = load(owner, account_id)
    a, s, _, row = ctx
    data = row["data"]
    saved = data["saved"]
    k = str(body.id)
    fingerprint = sha256(body.model_dump_json().encode()).hexdigest()
    if row.get("request_id") == str(body.request) and row["fingerprint"] == fingerprint:
        return view(owner, ctx)
    check(ctx, body)
    if body.action == "goal" and body.goal and body.goal.id == body.id:
        update_goal(ctx, body.goal)
    elif body.action == "save" and body.plan and body.name:
        if k in saved or len(saved) >= 12:
            raise HTTPException(
                409, "Use a new ID or delete an old comparison (limit 12)."
            )
        src = snapshot(ctx, body.plan)
        report = execute(owner, src, body.plan)
        saved[k] = dict(
            name=body.name,
            source=src.model_dump(mode="json"),
            plan=body.plan.model_dump(mode="json"),
            summary=[r.closing for r in report.results],
        )
    elif body.action == "delete" and k in saved:
        del saved[k]
    elif body.action == "rename" and k in saved and body.name:
        saved[k]["name"] = body.name
    else:
        raise HTTPException(422, "Invalid change.")
    outcome = (
        get_supabase_service_client()
        .rpc(
            "plan_commit",
            dict(
                subject=owner.id,
                aid=a["id"],
                expected=body.revision,
                vintage=s.revision,
                rid=str(body.request),
                digest=fingerprint,
                body=data,
            ),
        )
        .execute()
        .data
    )
    if "error" in outcome:
        raise HTTPException(outcome["error"], "Refresh or reduce saved data.")
    row["revision"] += 1
    return view(owner, ctx)
