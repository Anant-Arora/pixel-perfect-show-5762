from datetime import date
from collections import Counter
from decimal import Decimal
from hashlib import sha256

from fastapi import HTTPException
from app.api.privacy import require
from app.core.supabase_client import get_supabase_service_client
from app.ledger.ingest import digest, parse
from app.ledger.facts import reconcile, recurring


def write(identity, operation, payload):
    require(identity.db, "financial")
    reply = (
        get_supabase_service_client()
        .rpc(
            "ledger_write",
            {"subject": identity.id, "operation": operation, "payload": payload},
        )
        .execute()
        .data
    )
    if "error" in reply:
        raise HTTPException(
            reply["error"],
            {
                409: "Refresh preview or check idempotency key.",
                403: "Financial consent required.",
                404: "Resource unavailable.",
                422: "No usable rows.",
            }.get(reply["error"], "Invalid operation."),
        )
    return reply


def account(db, aid):
    rows = (
        db.table("ledger_accounts")
        .select("*")
        .eq("id", str(aid))
        .limit(1)
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(404, "Account unavailable.")
    return rows[0]


def pages(db, table, aid, fields="*", published=False):
    offset = 0
    while True:
        query = db.table(table).select(fields).eq("account_id", str(aid))
        if published:
            query = query.eq("state", "published")
        batch = query.order("id").range(offset, offset + 499).execute().data
        if not batch:
            break
        yield from batch
        offset += len(batch)


def aliases(db, aid):
    return {row["alias_hash"]: row for row in pages(db, "ledger_aliases", aid)}


def quality_report(i):
    rows = i["rows"]
    selected = [r for r in rows if r["status"] in ("accepted", "ready")]
    sums = {
        d: sum(r["minor"] for r in selected if r["direction"] == d)
        for d in ("credit", "debit")
    }
    i["quality"] = dict(
        counts=Counter(r["status"] for r in rows),
        errors=Counter(r["error"] for r in rows if "error" in r),
        warnings=Counter(r["warning"] for r in rows if "warning" in r),
        credit_minor=sums["credit"],
        debit_minor=sums["debit"],
        net_minor=sums["credit"] - sums["debit"],
    )
    return i


def stage(identity, a, blob, options, key=None):
    try:
        content = parse(blob, a, aliases(identity.db, a["id"]), options)
    except ValueError as exc:
        raise HTTPException(413 if str(exc) == "row_limit" else 400, str(exc)) from None
    if not content.get("rows"):
        raise HTTPException(400, "Invalid CSV.")
    checksum = digest(a["id"], sha256(blob).hexdigest(), options)
    return quality_report(
        write(
            identity,
            "stage",
            dict(
                content,
                source="csv",
                revision=a["revision"],
                digest=checksum,
                file_hash=digest(a["id"], sha256(blob).hexdigest()),
                key=digest(key or checksum),
                account_id=a["id"],
            ),
        )
    )


def confirm(identity, aid, iid, revision, keep):
    return write(
        identity,
        "confirm",
        dict(account_id=str(aid), import_id=str(iid), revision=revision, keep=keep),
    )


def report(db, aid, start, end, budget=None, include_recurring=False):
    if end < start or (end - start).days > 3660:
        raise HTTPException(422, "Invalid period or more than ten years.")
    a = account(db, aid)
    imports = list(
        pages(db, "ledger_imports", aid, "id,starts,ends,declared,receipt", True)
    )
    history = list(
        pages(
            db,
            "transactions",
            aid,
            "id,txn_date,minor,direction,merchant,category,transaction_type",
        )
    )
    if account(db, aid)["revision"] != a["revision"]:
        raise HTTPException(409, "Ledger changed. Retry.")
    require(db, "financial")
    result = reconcile(a, history, imports, start, end, budget)
    if include_recurring:
        result["candidates"] = recurring(
            [
                r
                for r in history
                if start.isoformat() <= r["txn_date"] <= end.isoformat()
            ],
            end,
        )
    return result


def legacy_summary(db, receipt):
    """Adapt current revision for P02 consumers. Never send row keys or source narratives."""
    start, end = (
        date.fromisoformat(receipt[k]) for k in ("period_start", "period_end")
    )
    f = report(db, receipt["account_id"], start, end)
    factor = Decimal(10) ** f["scale"]

    def amount(n):
        return str(Decimal(n) / factor)

    t = f["totals"]
    return dict(
        analysis_period={
            "from": str(start),
            "to": str(end),
            "months_available": len(f["budgets"]),
        },
        currency=f["currency"],
        revision=f["revision"],
        overview=dict(
            total_income=amount(t["income"]),
            total_spending=amount(t["expenditure"]),
            total_refunds=amount(t["refunds"]),
            net_cash_flow=amount(t["net"]),
            transaction_count=t["count"],
        ),
        data_quality={
            "coverage": f["coverage"],
            "whole_month": len(f["budgets"]) == 1
            and next(iter(f["budgets"].values()))["complete"],
        },
        monthly_totals=[
            dict(month=m, total_spending=amount(v["spent"]))
            for m, v in f["budgets"].items()
        ],
        categories=[
            dict(category=k, total_spent=amount(v)) for k, v in f["categories"].items()
        ],
        top_merchants=[
            dict(merchant=k, total_spend=amount(v)) for k, v in f["merchants"].items()
        ],
    )
