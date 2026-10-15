from typing import Any

from app.ai.constants import OUT_OF_SCOPE_RESPONSE
from app.schemas.ai import ChatAnswer, EvidenceItem, NudgeResponse, SpendingAnalysis
from app.schemas.facts import NudgeFactsBlock


def build_fallback_nudge(facts: NudgeFactsBlock) -> NudgeResponse:
    """Return a safe nudge using only deterministic supplied facts."""

    purchase = facts.purchase
    history = facts.merchant_history
    budget = facts.budget

    evidence: list[EvidenceItem] = []

    if history.purchases_last_365_days >= 2:
        evidence.append(
            EvidenceItem(
                fact=(
                    f"You have {history.purchases_last_365_days} recorded "
                    f"purchase(s) from {history.merchant} in the last 365 days."
                )
            )
        )

    if history.last_purchase_date:
        evidence.append(
            EvidenceItem(
                fact=(
                    f"Your most recent recorded purchase from "
                    f"{history.merchant} was on {history.last_purchase_date}."
                )
            )
        )

    if (
        budget.budget_status == "available"
        and budget.budget_remaining is not None
        and float(purchase["amount"]) > budget.budget_remaining
    ):
        evidence.append(
            EvidenceItem(
                fact=(
                    "The intended purchase amount is greater than the "
                    "remaining monthly budget in the supplied facts."
                )
            )
        )

        return NudgeResponse(
            verdict="think_twice",
            reason=(
                "This purchase is above the remaining monthly budget shown "
                "in your profile context."
            ),
            evidence=evidence,
            suggestion=(
                "You may want to review your remaining budget and decide "
                "whether this purchase still fits your priorities."
            ),
            confidence="high"
        )

    if history.purchases_last_365_days >= 3:
        return NudgeResponse(
            verdict="think_twice",
            reason=(
                "There are several recorded purchases from this merchant, "
                "so this may be worth reviewing before another purchase."
            ),
            evidence=evidence,
            suggestion=(
                "You may want to compare this item with your recent purchases "
                "before deciding."
            ),
            confidence="medium"
        )

    if not evidence:
        evidence.append(
            EvidenceItem(
                fact=(
                    "There is limited matching purchase history in the "
                    "supplied facts."
                )
            )
        )

    return NudgeResponse(
        verdict="go_ahead",
        reason=(
            "The supplied facts do not show a strong repeat-purchase or "
            "budget reason to pause."
        ),
        evidence=evidence,
        suggestion=(
            "You may want to decide based on whether the item fits your "
            "current priorities."
        ),
        confidence="low"
    )


def build_fallback_chat_answer(
    financial_summary: dict[str, Any],
    question: str,
) -> ChatAnswer:
    """Return a cautious answer using only deterministic summary facts."""

    overview = financial_summary.get("overview") or {}
    period = financial_summary.get("analysis_period") or {}
    data_facts: list[str] = []

    transaction_count = overview.get("transaction_count")
    if transaction_count is not None:
        data_facts.append(
            f"The uploaded summary includes {transaction_count} accepted transactions."
        )

    total_spending = overview.get("total_spending")
    if total_spending is not None:
        data_facts.append(
            f"Total spending in the summary period is {total_spending}."
        )

    period_from = period.get("from")
    period_to = period.get("to")
    if period_from and period_to:
        data_facts.append(
            f"The summary covers {period_from} through {period_to}."
        )

    if not data_facts:
        data_facts.append(
            "The uploaded summary is available, but no overview totals were found."
        )

    return ChatAnswer(
        answer=(
            "I could not generate a full AI answer right now, so here is a "
            "cautious summary based on your uploaded data. "
            + OUT_OF_SCOPE_RESPONSE
        ),
        data_facts=data_facts[:8],
        interpretation=(
            "This is a limited fallback view. You may want to retry your "
            "question in a moment."
        ),
        needs_clarification=False,
    )


def build_fallback_spending_analysis(
    financial_summary: dict[str, Any],
) -> SpendingAnalysis:
    """Return cautious spending observations from summary facts only."""

    overview = financial_summary.get("overview") or {}
    period = financial_summary.get("analysis_period") or {}
    categories = financial_summary.get("categories") or []
    months_available = int(period.get("months_available") or 1)

    data_facts: list[str] = []
    observations: list[str] = []
    limitations: list[str] = [
        "This is a fallback summary because the AI service was unavailable.",
        "Figures come only from your uploaded statement summary.",
    ]

    if overview.get("total_spending") is not None:
        data_facts.append(
            f"Total spending in the period: {overview['total_spending']}."
        )

    if overview.get("total_income") is not None:
        data_facts.append(
            f"Total income in the period: {overview['total_income']}."
        )

    if categories:
        top = categories[0]
        data_facts.append(
            f"Highest spending category: {top.get('category')} "
            f"({top.get('total_spend')})."
        )

    if months_available < 2:
        limitations.append(
            "Only one month of data is available, so month-over-month "
            "comparisons are not shown."
        )

    if data_facts:
        observations.append(
            "Your uploaded data shows where spending is concentrated; "
            "you may want to review the largest categories at your own pace."
        )
    else:
        observations.append(
            "There is limited overview information in the current summary."
        )

    summary_text = (
        "Here is a cautious view of your uploaded spending summary. "
        "This is optional guidance, not a prediction of future spending."
    )

    return SpendingAnalysis(
        summary=summary_text,
        data_facts=data_facts[:8],
        observations=observations[:6],
        optional_suggestions=[
            "You may want to review your largest categories when you have time."
        ],
        limitations=limitations[:4],
    )