from fastapi import APIRouter, Depends, HTTPException, status

from app.ai.nudge_service import create_purchase_nudge
from app.api.deps import get_current_user_id
from app.core.supabase_client import get_supabase_service_client
from app.schemas.api import NudgeRequest

router = APIRouter(prefix="/nudge", tags=["Nudge"])


@router.post("")
def create_nudge(
    request: NudgeRequest,
    user_id: str = Depends(get_current_user_id),
):
    supabase = get_supabase_service_client()

    summary_response = (
        supabase.table("processed_statement_summaries")
        .select("summary")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )

    summary_rows = summary_response.data or []

    if not summary_rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No processed statement summary found. Upload a statement first.",
        )

    summary = summary_rows[0]["summary"]

    profile_response = (
        supabase.table("profiles")
        .select("profile")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    profile_rows = profile_response.data or []
    profile = profile_rows[0].get("profile", {}) if profile_rows else {}

    nudge, metadata = create_purchase_nudge(
        summary=summary,
        purchase={
            "merchant": request.merchant,
            "item": request.item,
            "amount": request.amount,
            "category": request.category,
        },
        profile=profile,
        feedback_summary=[],
    )

    insert_response = (
        supabase.table("nudges")
        .insert({
            "user_id": user_id,
            "merchant": request.merchant,
            "item": request.item,
            "amount": request.amount,
            "category": request.category,
            "verdict": nudge.verdict,
            "confidence": nudge.confidence,
            "reason": nudge.reason,
            "evidence": nudge.evidence,
            "suggestion": nudge.suggestion,
            "status": "active",
        })
        .execute()
    )

    saved_nudge = insert_response.data[0] if insert_response.data else {}

    return {
        "nudge_id": saved_nudge.get("id"),
        "nudge": nudge.model_dump(),
        "source": metadata["source"],
        "fallback_used": metadata["fallback_used"],
    }