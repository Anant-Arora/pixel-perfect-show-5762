from typing import Literal

from pydantic import BaseModel, Field


Verdict = Literal["go_ahead", "think_twice", "skip"]
Confidence = Literal["low", "medium", "high"]
NudgeSource = Literal["gemini", "fallback"]
NudgeStatus = Literal["active", "dismissed", "later"]
FeedbackType = Literal[
    "helpful",
    "not_helpful",
    "not_relevant",
    "dismissed",
    "review_later",
    "bought_anyway",
    "skipped_purchase"
]


class EvidenceItem(BaseModel):
    fact: str = Field(
        min_length=1,
        max_length=300,
        description="A fact copied only from the supplied facts block."
    )


class NudgeResponse(BaseModel):
    verdict: Verdict
    reason: str = Field(min_length=1, max_length=500)
    evidence: list[EvidenceItem] = Field(min_length=1, max_length=5)
    suggestion: str = Field(min_length=1, max_length=400)
    confidence: Confidence


class IntendedPurchase(BaseModel):
    merchant: str = Field(min_length=1, max_length=100)
    item: str = Field(min_length=1, max_length=150)
    amount: float = Field(gt=0, le=1_000_000)
    category: str | None = Field(default=None, max_length=80)


class PurchaseNudgeRequest(BaseModel):
    purchase: IntendedPurchase


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2_000)


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1_000)
    recent_messages: list[ChatMessage] = Field(
        default_factory=list,
        max_length=10
    )


class ChatAnswer(BaseModel):
    answer: str = Field(min_length=1, max_length=1_500)
    data_facts: list[str] = Field(
        default_factory=list,
        max_length=8,
        description="Facts directly supported by uploaded-data context."
    )
    general_perspective: str | None = Field(
        default=None,
        max_length=700,
        description="Optional general guidance, clearly not presented as user data."
    )
    interpretation: str | None = Field(
        default=None,
        max_length=700,
        description="Cautious interpretation of supplied user data."
    )
    needs_clarification: bool = False
    clarification_question: str | None = Field(default=None, max_length=250)
    safety_note: str | None = Field(
        default=None,
        max_length=350,
        description="Short note for educational or regulated topics when needed."
    )


class FeedbackRequest(BaseModel):
    nudge_id: str = Field(min_length=1, max_length=100)
    feedback_type: FeedbackType


class ProfileAnswers(BaseModel):
    income_range: str | None = Field(default=None, max_length=100)
    monthly_budget: float | None = Field(default=None, gt=0)
    savings_goal: str | None = Field(default=None, max_length=300)
    fixed_expenses: str | None = Field(default=None, max_length=500)
    categories_to_reduce: list[str] = Field(
        default_factory=list,
        max_length=10
    )
    upcoming_plans: str | None = Field(default=None, max_length=300)


class InsightItem(BaseModel):
    id: str
    verdict: Verdict
    reason: str
    evidence: list[EvidenceItem]
    suggestion: str
    confidence: Confidence
    source: NudgeSource
    status: NudgeStatus

class SpendingAnalysis(BaseModel):
    summary: str = Field(min_length=1, max_length=1_200)
    data_facts: list[str] = Field(default_factory=list, max_length=8)
    observations: list[str] = Field(default_factory=list, max_length=6)
    optional_suggestions: list[str] = Field(default_factory=list, max_length=5)
    limitations: list[str] = Field(default_factory=list, max_length=4)