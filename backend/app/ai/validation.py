import re
from typing import Any

from app.schemas.ai import NudgeResponse
from app.schemas.facts import NudgeFactsBlock


NUMBER_PATTERN = re.compile(r"(?<![\w.])\d+(?:\.\d+)?(?![\w.])")


def validate_nudge_response(
    response: NudgeResponse,
    facts: NudgeFactsBlock
) -> NudgeResponse:
    """
    Validate basic response safety and ensure obvious numbers were supplied
    in the facts block. This is a guardrail, not financial advice.
    """

    if not response.evidence:
        raise ValueError("Nudge response must contain at least one evidence item.")

    serialized_facts = str(facts.model_dump())
    serialized_response = (
        response.reason
        + " "
        + response.suggestion
        + " "
        + " ".join(item.fact for item in response.evidence)
    )

    for number_text in NUMBER_PATTERN.findall(serialized_response):
        if number_text not in serialized_facts:
            raise ValueError(
                "Nudge response contains a number not present in supplied facts: "
                + number_text
            )

    if (
        facts.analysis_period.get("months_available", 0) < 2
        and "last month" in serialized_response.lower()
    ):
        raise ValueError(
            "Nudge response made a month-over-month claim with one month of data."
        )

    prohibited_terms = [
        "fraud",
        "wasting money",
        "overcharged",
        "guaranteed savings"
    ]

    lowered_response = serialized_response.lower()

    for term in prohibited_terms:
        if term in lowered_response:
            raise ValueError(
                "Nudge response contains prohibited language: " + term
            )

    return response