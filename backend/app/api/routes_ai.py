from app.ai.safety import validate_ai_payload
from fastapi import HTTPException
from app.ai.permission import authorised_dispatch
from fastapi import APIRouter, Depends

from app.ai.analysis_service import create_spending_analysis
from app.ai.chat_service import create_chat_answer
from app.api.deps import get_current_user_id, user_db
from app.api.privacy import require, allowed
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
    db=Depends(user_db), user_id: str = Depends(get_current_user_id),
):
    supabase = db
    require(db, "financial", "external_ai")
    summary = get_latest_summary(supabase, user_id)
    profile = get_profile_context(supabase, user_id)
    feedback_summary = get_feedback_summary(supabase, user_id) if allowed(db, "behavioural") else []
    memory = allowed(db, "memory")
    history = get_recent_chat_messages(supabase, user_id) if memory else []

    try:
        validate_ai_payload({"question": request.question, "history": history})
    except ValueError:
        raise HTTPException(422, "Remove sensitive identifiers from chat.") from None
    scopes = ["financial", "external_ai"]
    if feedback_summary:
        scopes.append("behavioural")
    if history:
        scopes.append("memory")
    with authorised_dispatch(lambda: require(db, *scopes)):
        answer = create_chat_answer(
            financial_summary=summary,
            question=request.question,
            profile_context=profile,
            feedback_summary=feedback_summary,
            recent_messages=history,
        )

    if memory and allowed(db, "memory"):
        get_supabase_service_client().table("chat_messages").insert(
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

    return answer.model_dump()


@router.get("/insights")
def get_insights(
    db=Depends(user_db), user_id: str = Depends(get_current_user_id),
):
    supabase = db
    require(db, "financial", "external_ai")
    summary = get_latest_summary(supabase, user_id)
    profile = get_profile_context(supabase, user_id)
    feedback_summary = get_feedback_summary(supabase, user_id) if allowed(db, "behavioural") else []

    scopes = ["financial", "external_ai"]
    if feedback_summary:
        scopes.append("behavioural")
    with authorised_dispatch(lambda: require(db, *scopes)):
        analysis = create_spending_analysis(
            financial_summary=summary,
            profile_context=profile,
            feedback_summary=feedback_summary,
        )

    return analysis.model_dump()
