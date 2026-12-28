"""RLS-scoped on-demand forecasts and as-known historical reconstruction."""

from datetime import date, datetime, time, timezone, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo
from time import perf_counter
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.api.ledger import Owner
from app.api.privacy import require
from app.ledger.service import account
from app.twin.engine import replay
from app.forecast.contracts import Forecast
from app.forecast.service import predict
from app.forecast.monitor import monitor

router = APIRouter(prefix="/v1/accounts/{account_id}/forecast", tags=["Forecast"])
DAY = timedelta(days=1)


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")
    end: date = Field(ge=date(1901, 1, 1))
    horizon: int = Field(strict=True)
    revision: int | None = Field(None, ge=0)
    twin_revision: int | None = Field(None, ge=0)
    budget: int | None = Field(None, gt=0, le=10**15, strict=True)

    @model_validator(mode="after")
    def horizons(self):
        if self.horizon not in (7, 30):
            raise ValueError("unsupported horizon")
        return self


def read(owner, a, end, cutoff=None):
    start = end - 179 * DAY
    raw = (
        owner.db.rpc(
            "twin_read",
            dict(
                ccy=a["currency"],
                first_day=str(start),
                last_day=str(end),
                known=cutoff.isoformat() if cutoff else None,
            ),
        )
        .execute()
        .data
    )
    if "error" in raw:
        raise HTTPException(raw["error"], "Forecast snapshot unavailable.")
    aid = a["id"]
    single = len(raw["accounts"] or []) == 1
    raw["accounts"] = [v for v in raw["accounts"] or [] if v["id"] == aid]
    if not raw["accounts"]:
        raise HTTPException(404, "No account at this cutoff.")
    for key in ("postings", "imports", "prefix"):
        raw[key] = [v for v in raw[key] or [] if v["account_id"] == aid]
    raw["events"] = [
        v for v in raw["events"] or [] if v["kind"] != "account" or v["entity"] == aid
    ]
    return replay(raw, owner.id, a["currency"], start, end), single


def run(owner, account_id, body, history=False):
    begin = perf_counter()
    aid = str(account_id)
    a = account(owner.db, aid)
    zone = ZoneInfo(a["zone"])
    today = datetime.now(zone).date()
    if body.end > today:
        raise HTTPException(422, "Future close unavailable.")
    cutoff = None
    if history:
        if body.end + DAY * body.horizon >= today:
            raise HTTPException(422, "Wait for the outcome window.")
        cutoff = datetime.combine(body.end + DAY, time.min, zone) - timedelta(
            microseconds=1
        )
    s, single = read(owner, a, body.end, cutoff)
    if (body.revision is not None and body.revision != s.ledger_revisions[aid]) or (
        body.twin_revision is not None and body.twin_revision != s.revision
    ):
        raise HTTPException(409, "Financial data changed. Refresh.")
    result = predict(s, aid, body.horizon, body.budget, single)
    if history and result.bands:
        outcome, _ = read(owner, a, body.end + DAY * body.horizon)
        if not any(hi > body.end for _, _, hi in outcome.quality["missing"]):
            for key, field in (
                ("income", "income"),
                ("spend", "spending"),
                ("net", "cash_flow"),
            ):
                actual = sum(
                    getattr(d, field) for d in outcome.history[-body.horizon :]
                )
                result.accuracy[key] = actual - result.bands[key].median
                monitor.outcome(actual, result.bands[key])
    require(owner.db, "financial")
    x = result.evidence
    monitor.observe(
        1000 * (perf_counter() - begin),
        1 - result.days / 180,
        (x.get("trend") or 0) / max(1, x.get("spend_60_sd") or 0),
        result.status != "available",
    )
    return result


@router.post("")
def forecast(owner: Owner, account_id: UUID, body: Request) -> Forecast:
    try:
        return run(owner, account_id, body)
    except HTTPException:
        raise
    except Exception:
        monitor.observe(0, failure=True)
        raise HTTPException(503, "Forecast temporarily unavailable.") from None


@router.post("/history")
def historical(owner: Owner, account_id: UUID, body: Request) -> Forecast:
    return run(owner, account_id, body, True)
