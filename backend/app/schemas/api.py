from pydantic import BaseModel, Field, ConfigDict


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class NudgeRequest(Input):
    merchant: str = Field(min_length=1, max_length=120)
    item: str = Field(min_length=1, max_length=160)
    amount: float = Field(gt=0)
    category: str | None = Field(default=None, max_length=80)


class AskRequest(Input):
    question: str = Field(min_length=1, max_length=1_000)


class FeedbackRequest(Input):
    nudge_id: str = Field(min_length=1, max_length=64)
    feedback: str = Field(min_length=1, max_length=40)
    comment: str | None = Field(default=None, max_length=500)


class ProfileRequest(Input):
    monthly_budget: float | None = Field(default=None, ge=0)
    main_goal: str | None = Field(default=None, max_length=200)
    preferences: dict | None = None


class UploadResponse(BaseModel):
    upload_id: str
    summary_id: str
    rows_found: int
    rows_accepted: int
    rows_rejected: int
    period_start: str | None = None
    period_end: str | None = None
    months_available: int
    processing_status: str