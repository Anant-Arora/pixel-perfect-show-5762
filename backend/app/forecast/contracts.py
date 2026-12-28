from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, Field
from .registry import MODEL


class Band(BaseModel):
    floor: int
    low: int
    median: int
    high: int
    ceiling: int
    method: str
    coverage: float
    seasonal: int
    raw: float
    adjustment: float
    contributions: dict[str, float] = Field(default_factory=dict)


class Step(BaseModel):
    day: date
    due: int
    mean_close: int | None
    low: int | None
    high: int | None


class Forecast(BaseModel):
    owner: str
    account: str
    currency: str
    scale: int
    known: datetime
    calculated: datetime
    revision: int
    ledger_revision: int
    version: str = MODEL
    horizon: Literal[7, 30]
    start: date | None
    end: date
    days: int
    status: Literal["available", "limited", "baseline", "unreliable", "insufficient"]
    reasons: list[str]
    evidence: dict[str, float | None] = Field(default_factory=dict)
    bands: dict[str, Band] = Field(default_factory=dict)
    expected: dict[str, float] = Field(default_factory=dict)
    categories: dict[str, float] = Field(default_factory=dict)
    risks: dict[str, float] = Field(default_factory=dict)
    trajectory: list[Step] = Field(default_factory=list)
    samples: int = 0
    observed_spend: int | None = None
    confirmed: int = 0
    budget: int | None = None
    accuracy: dict[str, int] = Field(default_factory=dict)
