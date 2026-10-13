from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user_id
from app.core.supabase_client import get_supabase_service_client
from app.schemas.api import FeedbackRequest, ProfileRequest

router = APIRouter(tags=["User"])


@router.get("/profile")
def get_profile(user_id: str = Depends(get_current_user_id)):
    supabase = get_supabase_service_client()

    response = (
        supabase.table("profiles")
        .select("id, display_name, currency, monthly_budget, main_goal, onboarding_done, profile")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    rows = response.data or []

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found.",
        )

    return rows[0]


@router.post("/profile")
def save_profile(
    request: ProfileRequest,
    user_id: str = Depends(get_current_user_id),
):
    supabase = get_supabase_service_client()

    existing = (
        supabase.table("profiles")
        .select("profile")
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    existing_rows = existing.data or []
    current_profile = existing_rows[0].get("profile", {}) if existing_rows else {}

    updated_profile = {
        **current_profile,
        **(request.preferences or {}),
    }

    update_data = {
        "monthly_budget": request.monthly_budget,
        "main_goal": request.main_goal,
        "profile": updated_profile,
    }

    update_data = {
        key: value for key, value in update_data.items()
        if value is not None
    }

    response = (
        supabase.table("profiles")
        .update(update_data)
        .eq("id", user_id)
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found.",
        )

    return response.data[0]


@router.post("/feedback")
def save_feedback(
    request: FeedbackRequest,
    user_id: str = Depends(get_current_user_id),
):
    supabase = get_supabase_service_client()

    nudge_response = (
        supabase.table("nudges")
        .select("id")
        .eq("id", request.nudge_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )

    if not nudge_response.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Nudge not found for this user.",
        )

    response = (
        supabase.table("nudge_feedback")
        .insert({
            "user_id": user_id,
            "nudge_id": request.nudge_id,
            "feedback": request.feedback,
            "comment": request.comment,
        })
        .execute()
    )

    return {"feedback_id": response.data[0]["id"], "saved": True}