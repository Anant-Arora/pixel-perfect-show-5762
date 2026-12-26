from app.ai.permission import authorised_dispatch
from fastapi import APIRouter, Depends, HTTPException, status

from app.ai.nudge_service import create_purchase_nudge
from app.api.deps import get_current_user_id, user_db
from app.api.privacy import require, allowed
from app.api.user_context import (
    get_feedback_summary,
    get_latest_summary,
    get_profile_context,
)
from app.core.supabase_client import get_supabase_service_client
from app.schemas.api import NudgeRequest

router = APIRouter(prefix="/nudge", tags=["Nudge"])


def _nudge_type(category: str | None) -> str:
    if not category:
        return "purchase"
    cleaned = category.strip().lower().replace(" ", "_")
    return cleaned[:40] or "purchase"


@router.post("")
def create_nudge(
    request: NudgeRequest,
    db=Depends(user_db), user_id: str = Depends(get_current_user_id),
):
    supabase = db

    require(db, "financial", "external_ai", "recommendations")
    summary = get_latest_summary(supabase, user_id)
    profile = get_profile_context(supabase, user_id)
    feedback_summary = get_feedback_summary(supabase, user_id) if allowed(db, "behavioural") else []

    scopes = ["financial", "external_ai", "recommendations"]
    if feedback_summary:
        scopes.append("behavioural")
    with authorised_dispatch(lambda: require(db, *scopes)):
        nudge, metadata = create_purchase_nudge(
            summary=summary,
            purchase={
                "merchant": request.merchant,
                "item": request.item,
                "amount": request.amount,
                "category": request.category,
            },
            profile=profile,
            feedback_summary=feedback_summary,
        )

    evidence_payload = [
        item.model_dump() if hasattr(item, "model_dump") else item
        for item in nudge.evidence
    ]

    require(db, "financial", "external_ai", "recommendations")
    insert_response = (
        get_supabase_service_client().table("nudges")
        .insert(
            {
                "user_id": user_id,
                "merchant": request.merchant,
                "item": request.item,
                "amount": request.amount,
                "type": _nudge_type(request.category),
                "verdict": nudge.verdict,
                "reason": nudge.reason,
                "evidence": evidence_payload,
                "suggestion": nudge.suggestion,
                "status": "active",
            }
        )
        .execute()
    )

    if not insert_response.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="The nudge could not be saved.",
        )

    saved_nudge = insert_response.data[0]

    return {
        "nudge_id": saved_nudge.get("id"),
        "nudge": nudge.model_dump(),
        "source": metadata["source"],
        "fallback_used": metadata["fallback_used"],
    }
