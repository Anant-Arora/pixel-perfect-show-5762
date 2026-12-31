from datetime import date
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, StrictInt, model_validator

Language = Literal["en", "hi", "hinglish"]
Intent = Literal["summary","income","spend","search","category","merchant","recurring",
    "refunds","budget","velocity","compare","wealth","assets","history","cashflow",
    "forecast","delay","liquidity","goals","purchase","scenario","reserve","habits","savings",
    "education","clarify","unsupported"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DelayInputs(Strict):
    payday: date | None = None
    delay_days: StrictInt | None = Field(None,ge=1,le=90)
    salary_minor: StrictInt | None = Field(None,gt=0,le=10**11)


class Scope(DelayInputs):
    account_id: UUID
    starts: date
    ends: date
    revision: StrictInt = Field(ge=0)
    category: str | None = Field(None,max_length=48)
    merchant: str | None = Field(None,max_length=64)
    reference: UUID | None = None
    gross: bool = False
    offset: StrictInt = Field(0,ge=0,le=50000)
    budget_minor: StrictInt | None = Field(None,gt=0,le=10**15)

    @model_validator(mode="after")
    def valid(self):
        if self.starts.year < 1901 or not 0 <= (self.ends-self.starts).days <= 365:
            raise ValueError("Invalid period")
        return self


class Plan(Scope):
    intent: Intent
    language: Language
    amount: StrictInt | None = Field(None,gt=0,le=10**14)
    pct: StrictInt | None = Field(None,ge=1,le=100)
    horizon: Literal[7,30] = 30
    months: StrictInt = Field(0,ge=0,le=120)
    metric: Literal["spend","balance","liquidity","net"] = "spend"
    salary: bool = False
    topic: str = "budget"


class Query(DelayInputs):
    account_id: UUID
    question: str = Field(min_length=1,max_length=500,pattern=r"\S")
    language: Language | None = None
    starts: date | None = None
    ends: date | None = None
    merchant: str | None = Field(None,min_length=1,max_length=64)
    category: str | None = Field(None,max_length=48)
    reference: UUID | None = None
    offset: StrictInt = Field(0,ge=0,le=50000)
    budget_minor: StrictInt | None = Field(None,gt=0,le=10**15)
    context: Plan | None = None
    remember: bool = False
    thread: UUID | None = None
    portfolio: bool = False
    suggest_related: bool = False


class Fact(Strict):
    label: str
    value: StrictInt
    unit: Literal["money","count","bps","days"] = "money"
    source: str = "ledger"
    detail: str = ""


class Answer(Strict):
    status: Literal["ok","clarify","unsupported","incomplete","unavailable"]
    answer: str
    plan: Plan
    currency: str
    scale: int
    coverage: str
    facts: list[Fact] = Field(default_factory=list,max_length=60)
    method: str
    evidence: list[str] = Field(default_factory=list,max_length=40)
    source: str = "P03"
    more: bool = False
    thread: UUID | None = None
    elapsed_ms: float = 0
    tool_ms: float = 0

