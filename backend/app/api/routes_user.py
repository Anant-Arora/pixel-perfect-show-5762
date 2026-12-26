from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user_id, user_db
from app.api.privacy import require
from app.api.user_context import get_profile_row
from app.core.supabase_client import get_supabase_service_client
from app.schemas.api import FeedbackRequest, ProfileRequest

router = APIRouter(tags=["User"])


@router.get("/profile")
def get_profile(db=Depends(user_db), user_id: str = Depends(get_current_user_id)):
    supabase = db
    row = get_profile_row(supabase, user_id)

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found.",
        )

    return {
        **row,
        "preferences": {},
    }


@router.post("/profile")
def save_profile(
    request: ProfileRequest,
    db=Depends(user_db), user_id: str = Depends(get_current_user_id),
):
    supabase = db

    if get_profile_row(supabase, user_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found.",
        )

    if request.preferences:
        raise HTTPException(422, "Use the dedicated preferences or consent controls.")
    update_data: dict = {}

    if request.monthly_budget is not None:
        update_data["monthly_budget"] = request.monthly_budget

    if request.main_goal is not None:
        update_data["main_goal"] = request.main_goal

    if not update_data:
        row = get_profile_row(supabase, user_id) or {}
        return {
            **row,
            "preferences": {},
        }

    response = (
        supabase.table("profiles")
        .update(update_data)
        .eq("id", user_id)
        .execute()
    )

    if not response.data:
        refreshed = get_profile_row(supabase, user_id)
        if not refreshed:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found.",
            )
        saved = refreshed
    else:
        saved = response.data[0]

    return {
        **saved,
        "preferences": {},
    }


@router.post("/feedback")
def save_feedback(
    request: FeedbackRequest,
    db=Depends(user_db), user_id: str = Depends(get_current_user_id),
):
    supabase = db

    require(db, "recommendations")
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

    feedback_value = request.feedback.strip()[:40]
    if request.comment:
        note = request.comment.strip().replace("\n", " ")[:200]
        combined = f"{feedback_value}: {note}"
        feedback_value = combined[:40]

    response = (
        get_supabase_service_client().table("nudge_feedback")
        .insert(
            {
                "user_id": user_id,
                "nudge_id": request.nudge_id,
                "feedback": feedback_value,
            }
        )
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Feedback could not be saved.",
        )

    return {"feedback_id": response.data[0]["id"], "saved": True}
