from datetime import date
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.api.deps import authenticate, Identity
from app.api.privacy import require
from app.api.routes_upload import bounded
from app.ledger.ingest import CATEGORIES, MERCHANTS, SCALES, digest, posting
from app.ledger.service import (
    account,
    aliases,
    confirm,
    report,
    stage,
    write,
    quality_report,
)

router = APIRouter(prefix="/v1", tags=["Financial ledger"])
BASE = "/accounts/{account_id}"
Limit = Annotated[int, Query(ge=1, le=200)]
Offset = Annotated[int, Query(ge=0, le=100000000)]
Key = Annotated[str, Field(min_length=8, max_length=100)]
Label = Annotated[str, Field(pattern=r"^[A-Za-z][ A-Za-z0-9.-]{0,63}$")]


def authorised(identity: Identity = Depends(authenticate)):
    require(identity.db, "financial")
    return identity


Owner = Annotated[Identity, Depends(authorised)]


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Account(Request):
    label: Label
    currency: str
    zone: str
    opening_minor: int | None = Field(None, strict=True, ge=-(10**15), le=10**15)
    opening_day: date | None = None


class Options(Request):
    starts: date | None = None
    ends: date | None = None
    order: Literal["DMY", "MDY"] | None = None
    decimal_comma: bool = False
    mapping: dict[str, str] = Field(default_factory=dict, max_length=12)
    key: Key | None = None


class Confirmation(Request):
    revision: int = Field(ge=0)
    keep: list[int] = Field(default_factory=list, max_length=10000)


class Entry(Request):
    date: date
    amount: str = Field(max_length=26, pattern=r"^[0-9]+(\.[0-9]+)?$")
    direction: Literal["credit", "debit"]
    description: str = Field(max_length=256)
    key: Key


class Correction(Request):
    revision: int = Field(ge=0)
    merchant: Label | None = None
    category: str
    subcategory: Label | None = None
    kind: Literal["income", "expense", "internal", "transfer", "refund", "reversal"]
    remember: bool = False


@router.post("/accounts")
def create(body: Account, owner: Owner):
    if (
        body.currency not in SCALES
        or (body.opening_day is None) != (body.opening_minor is None)
        or body.label.startswith("Statement ")
    ):
        raise HTTPException(422, "Check currency, label or opening balance.")
    try:
        ZoneInfo(body.zone)
    except (ValueError, ZoneInfoNotFoundError):
        raise HTTPException(422, "Invalid time zone.") from None
    return write(
        owner,
        "account",
        dict(body.model_dump(mode="json"), scale=SCALES[body.currency]),
    )


@router.get("/accounts")
def accounts(owner: Owner, limit: Limit = 50, offset: Offset = 0):
    return (
        owner.db.table("ledger_accounts")
        .select("*")
        .order("id")
        .range(offset, offset + limit - 1)
        .execute()
        .data
    )


@router.get("/categories")
def categories(owner: Owner):
    return CATEGORIES


@router.get(BASE + "/merchants")
def merchants(account_id: UUID, owner: Owner, limit: Limit = 50, offset: Offset = 0):
    account(owner.db, account_id)
    custom = (
        owner.db.table("ledger_aliases")
        .select("merchant,category")
        .eq("account_id", str(account_id))
        .order("id")
        .range(offset, offset + limit - 1)
        .execute()
        .data
    )
    return {"catalogue": MERCHANTS, "custom": custom}


@router.post(BASE + "/imports/preview")
def preview(
    account_id: UUID,
    file: UploadFile,
    owner: Owner,
    options: Annotated[str, Form(max_length=4096)] = "{}",
):
    try:
        opts = Options.model_validate_json(options)
    except ValidationError:
        raise HTTPException(422, "Invalid import options.") from None
    return stage(
        owner,
        account(owner.db, account_id),
        bounded(file),
        opts.model_dump(exclude={"key"}, exclude_defaults=True),
        opts.key,
    )


@router.post(BASE + "/imports/{import_id}/confirm")
def publish(account_id: UUID, import_id: UUID, body: Confirmation, owner: Owner):
    return confirm(owner, account_id, import_id, body.revision, body.keep)


@router.get(BASE + "/imports")
def imports(account_id: UUID, owner: Owner, limit: Limit = 50, offset: Offset = 0):
    account(owner.db, account_id)
    return (
        owner.db.table("ledger_imports")
        .select("id,source,state,starts,ends,created_at,revision,receipt,overlap")
        .eq("account_id", str(account_id))
        .order("created_at", desc=True)
        .order("id")
        .range(offset, offset + limit - 1)
        .execute()
        .data
    )


@router.get(BASE + "/imports/{import_id}")
def quality(account_id: UUID, import_id: UUID, owner: Owner):
    rows = (
        owner.db.table("ledger_imports")
        .select("*")
        .eq("account_id", str(account_id))
        .eq("id", str(import_id))
        .limit(1)
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(404, "Import unavailable.")
    return quality_report(rows[0])


@router.post(BASE + "/transactions")
def manual(account_id: UUID, body: Entry, owner: Owner):
    a = account(owner.db, account_id)
    data = body.model_dump(mode="json")
    data["reference"] = "manual:" + data.pop("key")
    try:
        row = posting(data, a, aliases(owner.db, account_id), 1)
    except ValueError as e:
        raise HTTPException(422, str(e)) from None
    i = write(
        owner,
        "stage",
        dict(
            account_id=str(account_id),
            rows=[row],
            starts=data["date"],
            ends=data["date"],
            source="manual",
            revision=a["revision"],
            declared=False,
            key=digest(body.key),
            digest=digest(str(account_id), data),
        ),
    )
    return i["receipt"] or confirm(owner, account_id, i["id"], i["revision"], [])


@router.get(BASE + "/transactions")
def transactions(
    account_id: UUID,
    owner: Owner,
    limit: Limit = 50,
    offset: Offset = 0,
    starts: date | None = None,
    ends: date | None = None,
    category: str | None = Query(None, max_length=64),
    direction: Literal["credit", "debit"] | None = None,
    kind: Literal["income", "expense", "refund", "reversal", "transfer", "internal"]
    | None = None,
    merchant: str | None = Query(None, max_length=64),
    q: str | None = Query(None, pattern="^[a-zA-Z0-9 .-]{1,64}$"),
):
    a = account(owner.db, account_id)
    if starts and ends and ends < starts:
        raise HTTPException(422, "Invalid period.")
    query = (
        owner.db.table("transactions")
        .select(
            "id,txn_date,minor,direction,category,subcategory,transaction_type,merchant,classification,upload_id,source_row,revision"
        )
        .eq("account_id", str(account_id))
    )
    if starts:
        query = query.gte("txn_date", str(starts))
    if ends:
        query = query.lte("txn_date", str(ends))
    if direction:
        query = query.eq("direction", direction)
    if category:
        query = query.eq("category", category)
    if kind:
        query = query.eq("transaction_type", kind)
    if merchant:
        query = query.eq("merchant", merchant)
    if q:
        query = query.ilike("merchant", f"%{q}%")
    items = (
        query.order("txn_date", desc=True)
        .order("id")
        .range(offset, offset + limit - 1)
        .execute()
        .data
    )
    if account(owner.db, account_id)["revision"] != a["revision"]:
        raise HTTPException(409, "Ledger changed. Retry.")
    return dict(
        items=items, revision=a["revision"], currency=a["currency"], scale=a["scale"]
    )


@router.put(BASE + "/transactions/{transaction_id}")
def correct(account_id: UUID, transaction_id: UUID, body: Correction, owner: Owner):
    if body.category not in CATEGORIES or body.remember and not body.merchant:
        raise HTTPException(422, "Invalid classification.")
    rows = (
        owner.db.table("transactions")
        .select("direction")
        .eq("id", str(transaction_id))
        .eq("account_id", str(account_id))
        .limit(1)
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(404, "Transaction unavailable.")
    expected = {"income": "credit", "refund": "credit", "expense": "debit"}.get(
        body.kind
    )
    if expected and expected != rows[0]["direction"]:
        raise HTTPException(422, "Direction conflict.")
    return write(
        owner,
        "correct",
        dict(body.model_dump(), account_id=str(account_id), id=str(transaction_id)),
    )


@router.get(BASE + "/summary")
@router.get(BASE + "/reconciliation")
@router.get(BASE + "/velocity")
@router.get(BASE + "/recurring")
def summary(
    account_id: UUID,
    starts: date,
    ends: date,
    owner: Owner,
    budget_minor: int | None = Query(None, ge=0, le=10**15),
):
    return report(owner.db, account_id, starts, ends, budget_minor, True)


class TransferPair(Request):
    account_id: UUID
    id: UUID
    revision: int = Field(ge=0)
    peer_account: UUID
    peer_id: UUID
    peer_revision: int = Field(ge=0)


@router.post("/transfers")
def pair(body: TransferPair, owner: Owner):
    return write(owner, "pair", body.model_dump(mode="json"))


@router.get(BASE + "/transactions/{transaction_id}/history")
def corrections(
    account_id: UUID,
    transaction_id: UUID,
    owner: Owner,
    limit: Limit = 50,
    offset: Offset = 0,
):
    a = account(owner.db, account_id)
    rows = (
        owner.db.table("ledger_corrections")
        .select("revision,previous,replacement")
        .eq("account_id", str(account_id))
        .eq("transaction_id", str(transaction_id))
        .order("revision", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
        .data
    )
    if account(owner.db, account_id)["revision"] != a["revision"]:
        raise HTTPException(409, "Ledger changed. Retry.")
    return {
        "revision": a["revision"],
        "items": [
            {
                "revision": r["revision"],
                **{
                    side: {
                        k: r[side].get(k)
                        for k in ("merchant", "category", "kind", "subcategory")
                    }
                    for side in ("previous", "replacement")
                },
            }
            for r in rows
        ],
    }
