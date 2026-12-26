from typing import Any

from app.schemas.facts import (
    BudgetFacts,
    CategoryFacts,
    FeedbackStats,
    MerchantPurchaseFacts,
    NudgeFactsBlock
)


def build_nudge_facts(
    summary: dict[str, Any],
    purchase: dict[str, Any],
    profile: dict[str, Any] | None = None,
    feedback_summary: list[str] | None = None
) -> NudgeFactsBlock:
    """Build a minimal facts-only context for one intended purchase."""

    profile = profile or {}
    feedback_summary = feedback_summary or []

    merchant_name = str(purchase["merchant"]).strip().lower()
    category_name = str(purchase.get("category") or "Other").strip().lower()

    repeat_checks = summary.get("repeat_purchase_checks", [])
    top_merchants = summary.get("top_merchants", [])
    categories = summary.get("categories", [])
    recurring_candidates = summary.get("recurring_candidates", [])

    repeat_match = next(
        (
            item for item in repeat_checks
            if str(item.get("merchant", "")).strip().lower() == merchant_name
        ),
        {}
    )

    merchant_total = next(
        (
            item for item in top_merchants
            if str(item.get("merchant", "")).strip().lower() == merchant_name
        ),
        {}
    )

    category_match = next(
        (
            item for item in categories
            if str(item.get("category", "")).strip().lower() == category_name
        ),
        {}
    )

    recurring_match = any(
        str(item.get("merchant", "")).strip().lower() == merchant_name
        for item in recurring_candidates
    )

    total_spent = float(merchant_total.get("total_spend", 0))
    merchant_count = int(merchant_total.get("transaction_count", 0))
    typical_amount = merchant_total.get("average_spend")

    monthly_budget = profile.get("monthly_budget")
    total_spending = float(
        summary.get("overview", {}).get("total_spending", 0)
    )

    period = summary.get("analysis_period", {})
    budget_available = (monthly_budget is not None and period.get("months_available") == 1
                        and summary.get("data_quality", {}).get("coverage") == "complete"
                        and summary.get("currency") == profile.get("currency")
                        and str(period.get("from", ""))[:7] == str(period.get("to", ""))[:7])

    budget_remaining = (
        round(float(monthly_budget) - total_spending, 2)
        if budget_available
        else None
    )

    return NudgeFactsBlock(
        analysis_period=summary.get("analysis_period", {}),
        purchase={
            "merchant": purchase["merchant"],
            "item": purchase["item"],
            "amount": float(purchase["amount"]),
            "category": purchase.get("category")
        },
        merchant_history=MerchantPurchaseFacts(
            merchant=purchase["merchant"],
            purchases_last_30_days=int(
                repeat_match.get("purchases_last_30_days", merchant_count)
            ),
            purchases_last_90_days=int(
                repeat_match.get("purchases_last_90_days", merchant_count)
            ),
            purchases_last_365_days=int(
                repeat_match.get("purchases_last_365_days", merchant_count)
            ),
            total_spent=total_spent,
            last_purchase_date=(
                repeat_match.get("last_purchase_date")
                or merchant_total.get("last_purchase_date")
            ),
            typical_purchase_amount=(
                round(float(typical_amount), 2)
                if typical_amount is not None
                else None
            ),
            possible_recurring=recurring_match
        ),
        category_history=(
            CategoryFacts(
                category=category_match.get("category", purchase.get("category") or "Other"),
                total_spent=float(category_match.get("total_spend", 0)),
                transaction_count=int(
                    category_match.get("transaction_count", 0)
                ),
                spending_share_percent=float(
                    category_match.get("spend_share_percent", 0)
                ),
                change_vs_last_month_percent=None
            )
            if purchase.get("category")
            else None
        ),
        budget=BudgetFacts(
            monthly_budget=(
                float(monthly_budget)
                if monthly_budget is not None
                else None
            ),
            budget_remaining=budget_remaining,
            budget_status=(
                "available"
                if budget_available
                else "unavailable"
            )
        ),
        feedback_stats=FeedbackStats(summary=feedback_summary),
        data_quality=summary.get("data_quality", {})
    )