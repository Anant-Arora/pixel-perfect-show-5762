from datetime import date, datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException
from app.api.ledger import Owner
from app.api.privacy import require
from app.core.supabase_client import get_supabase_service_client
from app.ledger.ingest import SCALES
from app.twin.engine import replay
from app.twin.model import Change, Event, State

router = APIRouter(prefix="/v1/twin", tags=["Financial twin"])


@router.post("/events")
def record(body: Change, owner: Owner) -> Event:
    if body.effective > datetime.now(timezone.utc).date() + timedelta(days=1):
        raise HTTPException(422, "Use the due date for future commitments.")
    result = (
        get_supabase_service_client()
        .rpc(
            "twin_write", {"subject": owner.id, "payload": body.model_dump(mode="json")}
        )
        .execute()
        .data
    )
    if "error" in result:
        raise HTTPException(
            result["error"],
            "Check account, duplicate label or stale revision. Refresh before retrying.",
        )
    return Event.model_validate(result)


@router.get("/state")
@router.get("/history")
@router.get("/compare")
@router.get("/indicators")
@router.get("/quality")
@router.get("/timeline")
@router.get("/register")
def state(
    owner: Owner,
    currency: str,
    starts: date | None = None,
    ends: date | None = None,
    known: datetime | None = None,
) -> State:
    now = datetime.now(timezone.utc)
    end = ends or now.date()
    start = starts or end
    if (
        currency not in SCALES
        or (known and (not known.tzinfo or known > now))
        or start.year < 1900
        or not 0 <= (end - start).days <= 365
        or end > now.date() + timedelta(days=1)
    ):
        raise HTTPException(422, "Check currency, dated cutoff and 366-day range.")
    raw = (
        owner.db.rpc(
            "twin_read",
            dict(
                ccy=currency,
                first_day=str(start),
                last_day=str(end),
                known=known.isoformat() if known else None,
            ),
        )
        .execute()
        .data
    )
    if "error" in raw:
        raise HTTPException(raw["error"], "Check permissions or narrow the period.")
    result = replay(raw, owner.id, currency, start, end)
    require(owner.db, "financial")
    return result
