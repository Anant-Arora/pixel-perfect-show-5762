from fastapi import APIRouter, Depends, HTTPException, status

from app.ai.analysis_service import create_spending_analysis
from app.ai.chat_service import create_chat_answer
from app.api.deps import get_current_user_id
from app.core.supabase_client import get_supabase_service_client
from app.schemas.api import AskRequest

router = APIRouter(tags=["AI"])


def _get_latest_summary(supabase, user_id: str) -> dict:
    response = (
        supabase.table("processed_statement_summaries")
        .select("summary")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )

    rows = response.data or []

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No processed statement summary found. Upload a statement first.",
        )

    return rows[0]["summary"]


def _get_profile(supabase, user_id: str) -> dict:
    response = (
        supabase.table("profiles")
        .select("profile")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    rows = response.data or []
    return rows[0].get("profile", {}) if rows else {}


@router.post("/ask")
def ask_question(
    request: AskRequest,
    user_id: str = Depends(get_current_user_id),
):
    supabase = get_supabase_service_client()
    summary = _get_latest_summary(supabase, user_id)
    profile = _get_profile(supabase, user_id)

    history_response = (
        supabase.table("chat_messages")
        .select("role, content")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(10)
        .execute()
    )

    history = list(reversed(history_response.data or []))

    answer = create_chat_answer(
        financial_summary=summary,
        question=request.question,
        profile_context=profile,
        feedback_summary=[],
        recent_messages=history,
    )

    supabase.table("chat_messages").insert([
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
    ]).execute()

    return answer.model_dump()


@router.get("/insights")
def get_insights(
    user_id: str = Depends(get_current_user_id),
):
    supabase = get_supabase_service_client()
    summary = _get_latest_summary(supabase, user_id)
    profile = _get_profile(supabase, user_id)

    analysis = create_spending_analysis(
        financial_summary=summary,
        profile_context=profile,
        feedback_summary=[],
    )

    return analysis.model_dump()