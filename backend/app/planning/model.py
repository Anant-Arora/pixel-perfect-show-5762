"""Versioned wire types. Amounts are always account minor units."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator

Money = Annotated[int, Field(strict=True, ge=0, le=10**11)]
Name = Annotated[str, Field(min_length=1, max_length=60)]
Cadence = Literal["once", "weekly", "monthly"]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, str_strip_whitespace=True)


class Goal(Record):
    id: UUID
    name: Name
    target: Money = Field(gt=0)
    funded: Money = 0
    deadline: date
    frequency: Literal["weekly", "monthly"] = "monthly"
    planned: Money = 0
    minimum: Money = 0
    maximum: Money = 10**11
    protected: Money = 0
    priority: int = Field(3, ge=1, le=5, strict=True)
    archived: bool = False

    @model_validator(mode="after")
    def limits(self):
        if (
            self.funded > self.target
            or not self.minimum <= self.planned <= self.maximum
        ):
            raise ValueError("Invalid funding bounds")
        return self


class Event(Record):
    kind: Literal[
        "purchase",
        "increase",
        "reduction",
        "subscription",
        "cancel",
        "raise",
        "cut",
        "delay",
        "pause",
        "emergency",
        "rent",
        "move",
        "education",
        "contribution",
        "income",
        "expense",
    ]
    start: date
    until: date | None = None
    repeat: Cadence = "once"
    amount: Money = 0
    delay: int = Field(1, ge=1, le=365, strict=True)
    goal: UUID | None = None

    @model_validator(mode="after")
    def valid(self):
        if (
            self.until
            and self.until < self.start
            or (self.kind == "contribution") != (self.goal is not None)
        ):
            raise ValueError("Invalid event")
        if self.kind in ("delay", "pause") and (self.repeat != "once" or self.amount):
            raise ValueError("Select income window only")
        return self


class Branch(Record):
    expense_bps: int = Field(0, ge=-10000, le=10000, strict=True)
    name: Name
    events: tuple[Event, ...] = Field(default=(), max_length=16)


class Assumptions(Record):
    income: Money = 0
    payday: int = Field(1, ge=1, le=31, strict=True)
    essential: Money = 0
    inflation_bps: int = Field(0, ge=0, le=5000, strict=True)
    reserve: Money = 0
    surplus: Money = 0
    budget: Money | None = None


class Plan(Record):
    version: Literal["p07.1"] = "p07.1"
    horizon: int = Field(30, ge=1, le=731, strict=True)
    assumptions: Assumptions = Assumptions()
    alternatives: tuple[Branch, ...] = Field(min_length=1, max_length=3)
    samples: int = Field(0, ge=0, le=512, strict=True)
    seed: int = Field(42, ge=0, le=2147483647, strict=True)


class Source(Record):
    account: UUID
    currency: str
    zone: str
    scale: int
    day: date
    known: datetime
    ledger: int
    twin: int
    generation: int
    opening: int
    reserved: int
    dues: tuple[tuple[date, str, int], ...]
    goals: tuple[Goal, ...]
    history: tuple[tuple[int, int], ...] = ()
    model: str | None = None
    warnings: tuple[str, ...] = ()
    postings: int = 0


class Progress(Record):
    id: UUID
    name: str
    target: int
    funded: int
    remaining: int
    required: int | None
    completion: date | None
    gap: int
    delay_days: int | None = None
    status: str


class Explanation(Record):
    day: date
    reason: str
    amount: int
    goal: str | None = None


class Frequencies(Record):
    draws: int
    blocks: int
    closing: tuple[int, int, int]
    minimum: tuple[int, int, int]
    shortfall: float
    depleted: float
    overrun: float | None
    goals: dict[str, float]
    half_change: float | None
    paired: tuple[int, int, int]


class Result(Record):
    name: str
    closing: int
    net: int
    minimum: int
    shortfall: date | None
    runway: int
    reserve: int
    coverage_days: int | None
    recovery: int
    available: int
    budget_left: int | None
    spending: int
    cost_delta: int = 0
    cash_delta: int = 0
    liquidity_delta: int = 0
    goals: list[Progress]
    bindings: list[Explanation]
    timeline: list[tuple[date, int, int]]
    monthly: dict[str, int]
    risk: Frequencies | None = None
