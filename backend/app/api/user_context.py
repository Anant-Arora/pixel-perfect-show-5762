from typing import Any

from fastapi import HTTPException, status


def get_latest_summary(supabase, user_id: str) -> dict[str, Any]:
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

    summary=rows[0]["summary"]
    if "account_id" in summary:
        from app.ledger.service import legacy_summary
        return legacy_summary(supabase,summary)
    return summary


def get_profile_row(supabase, user_id: str) -> dict[str, Any] | None:
    response = (
        supabase.table("profiles")
        .select(
            "id, display_name, currency, monthly_budget, main_goal, onboarding_done"
        )
        .eq("id", user_id)
        .limit(1)
        .execute()
    )

    rows = response.data or []
    return rows[0] if rows else None


def get_profile_context(supabase, user_id: str) -> dict[str, Any]:
    row = get_profile_row(supabase, user_id)
    if not row:
        return {}

    return {
        "monthly_budget": row.get("monthly_budget"),
        "main_goal": row.get("main_goal"),
        "currency": row.get("currency"),

    }


def get_feedback_summary(supabase, user_id: str) -> list[str]:
    response = (
        supabase.table("nudge_feedback")
        .select("feedback")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(25)
        .execute()
    )

    rows = response.data or []
    if not rows:
        return []

    counts: dict[str, int] = {}
    for row in rows:
        label = str(row.get("feedback") or "unknown").strip() or "unknown"
        counts[label] = counts.get(label, 0) + 1

    return [
        f"{count} recent nudge feedback entries marked '{label}'."
        for label, count in sorted(counts.items())
    ]


def get_recent_chat_messages(
    supabase,
    user_id: str,
    *,
    limit: int = 10,
) -> list[dict[str, str]]:
    response = (
        supabase.table("chat_messages")
        .select("role, content")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )

    return list(reversed(response.data or []))
