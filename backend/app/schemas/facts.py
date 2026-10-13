from typing import Literal

from pydantic import BaseModel, Field


class MerchantPurchaseFacts(BaseModel):
    merchant: str
    purchases_last_30_days: int = Field(ge=0)
    purchases_last_90_days: int = Field(ge=0)
    purchases_last_365_days: int = Field(ge=0)
    total_spent: float = Field(ge=0)
    last_purchase_date: str | None = None
    typical_purchase_amount: float | None = Field(default=None, ge=0)
    possible_recurring: bool = False


class CategoryFacts(BaseModel):
    category: str
    total_spent: float = Field(ge=0)
    transaction_count: int = Field(ge=0)
    spending_share_percent: float = Field(ge=0, le=100)
    change_vs_last_month_percent: float | None = None


class BudgetFacts(BaseModel):
    monthly_budget: float | None = Field(default=None, ge=0)
    budget_remaining: float | None = None
    budget_status: Literal["available", "unavailable"]


class FeedbackStats(BaseModel):
    summary: list[str] = Field(default_factory=list, max_length=10)


class NudgeFactsBlock(BaseModel):
    analysis_period: dict
    purchase: dict
    merchant_history: MerchantPurchaseFacts
    category_history: CategoryFacts | None = None
    budget: BudgetFacts
    feedback_stats: FeedbackStats
    data_quality: dict


class ChatFactsBlock(BaseModel):
    financial_summary: dict
    profile_context: dict
    feedback_stats: FeedbackStats