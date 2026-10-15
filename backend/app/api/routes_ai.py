from fastapi import APIRouter, Depends

from app.ai.analysis_service import create_spending_analysis
from app.ai.chat_service import create_chat_answer
from app.api.deps import get_current_user_id
from app.api.user_context import (
    get_feedback_summary,
    get_latest_summary,
    get_profile_context,
    get_recent_chat_messages,
)
from app.core.supabase_client import get_supabase_service_client
from app.schemas.api import AskRequest

router = APIRouter(tags=["AI"])


@router.post("/ask")
def ask_question(
    request: AskRequest,
    user_id: str = Depends(get_current_user_id),
):
    supabase = get_supabase_service_client()
    summary = get_latest_summary(supabase, user_id)
    profile = get_profile_context(supabase, user_id)
    feedback_summary = get_feedback_summary(supabase, user_id)
    history = get_recent_chat_messages(supabase, user_id)

    answer = create_chat_answer(
        financial_summary=summary,
        question=request.question,
        profile_context=profile,
        feedback_summary=feedback_summary,
        recent_messages=history,
    )

    try:
        supabase.table("chat_messages").insert(
            [
                {
                    "user_id": user_id,
                    "role": "user",
                    "content": request.question,
                },
                {
                    "user_id": user_id,
                    "role": "assistant",
                    "content": answer.answer,
                    "structured_data": answer.model_dump(),
                },
            ]
        ).execute()
    except Exception:
        pass

    return answer.model_dump()


@router.get("/insights")
def get_insights(
    user_id: str = Depends(get_current_user_id),
):
    supabase = get_supabase_service_client()
    summary = get_latest_summary(supabase, user_id)
    profile = get_profile_context(supabase, user_id)
    feedback_summary = get_feedback_summary(supabase, user_id)

    analysis = create_spending_analysis(
        financial_summary=summary,
        profile_context=profile,
        feedback_summary=feedback_summary,
    )

    return analysis.model_dump()
