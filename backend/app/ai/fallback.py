from app.schemas.ai import EvidenceItem, NudgeResponse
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