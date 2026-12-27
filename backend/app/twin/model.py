"""Versioned public contract. Money is always in the selected currency's minor units."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.ledger.ingest import SCALES

VERSION = "twin/1.0"
CLASSES = {
    "asset": ("cash", "fixed deposit", "investment", "mutual fund", "other asset"),
    "debt": ("education loan", "personal loan", "credit card", "other debt"),
    "reserve": ("reserved funds", "emergency fund"),
    "commitment": ("essential", "discretionary", "debt service"),
    "account": ("savings", "current", "cash"),
    "scope": ("register complete",),
}


class Value(BaseModel):
    model_config = ConfigDict(extra="forbid")
    currency: str
    label: str = Field(pattern=r"^[A-Za-z][A-Za-z0-9 .-]{0,63}$")
    class_name: str
    minor: int | None = Field(None, strict=True, ge=-(10**15), le=10**15)
    archived: bool = False
    cadence: Literal["once", "weekly", "monthly", "quarterly", "annual"] = "once"
    due: date | None = None
    until: date | None = None


class Change(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID
    revision: int = Field(ge=0)
    entity: UUID
    account_id: UUID | None = None
    effective: date = Field(ge=date(1900, 1, 1))
    kind: Literal["asset", "debt", "reserve", "commitment", "account", "scope"]
    data: Value

    @model_validator(mode="after")
    def check(self):
        v = self.data
        if v.currency not in SCALES or v.class_name not in CLASSES[self.kind]:
            raise ValueError("invalid class")
        if self.kind == "account":
            if self.account_id != self.entity:
                raise ValueError("link a ledger account")
        elif self.account_id is not None or (v.minor is not None and v.minor < 0):
            raise ValueError("invalid holding")
        if self.kind == "commitment" and not v.archived:
            if (
                not v.due
                or v.due < self.effective
                or not v.minor
                or v.until
                and v.until < v.due
            ):
                raise ValueError("invalid schedule")
        elif v.due or v.until or v.cadence != "once":
            raise ValueError("schedule only")
        if self.kind == "reserve" and not v.archived and v.minor is None:
            raise ValueError("missing amount")
        if self.kind == "scope" and v.minor is not None:
            raise ValueError("scope has no value")
        return self


class Event(Change):
    id: int
    recorded: datetime
    user_id: UUID
    revision: int = Field(default=0, exclude=True)
    ledger_revision: int | None = None


class Position(BaseModel):
    entity: str
    label: str
    kind: str
    class_name: str
    minor: int | None
    evidence: str
    effective: date | None
    age_days: int | None


class Day(BaseModel):
    day: date
    opening: int | None
    closing: int | None
    net_worth: int | None
    liquidity: int | None
    liquid: int | None
    assets: int | None
    debt: int | None
    reserved: int
    cash_flow: int
    income: int
    spending: int
    savings: int
    scheduled: int
    events: list[int]
    postings: int


class Metric(BaseModel):
    numerator: int | None
    denominator: int | None
    reason: str | None = None
    definition: str


class State(BaseModel):
    owner: str
    currency: str
    scale: int
    version: str = VERSION
    revision: int
    ledger_revisions: dict[str, int]
    known: datetime
    starts: date
    ends: date
    positions: list[Position]
    history: list[Day]
    events: list[Event]
    changes: dict[str, int | None]
    quality: dict
    indicators: dict[str, Metric]
    evidence: list[dict]
    corrections: list[dict]
    imports: list[dict]
    candidates: list[dict]
    scheduled: list[dict]
    period: dict
