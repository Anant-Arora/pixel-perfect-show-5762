from typing import Any

from app.ai.facts_builder import build_nudge_facts
from app.ai.fallback import build_fallback_nudge
from app.ai.generate import generate_structured_response
from app.ai.prompts import NUDGE_SYSTEM_PROMPT, build_nudge_prompt
from app.ai.safety import validate_ai_payload
from app.ai.validation import validate_nudge_response
from app.schemas.ai import NudgeResponse
from app.schemas.facts import NudgeFactsBlock


def create_purchase_nudge(
    summary: dict[str, Any],
    purchase: dict[str, Any],
    profile: dict[str, Any] | None = None,
    feedback_summary: list[str] | None = None
) -> tuple[NudgeResponse, dict[str, Any]]:
    """
    Create a structured purchase nudge.

    Uses Gemini once. If Gemini fails or validation rejects its response,
    returns a deterministic fallback based only on the facts block.
    """

    facts = build_nudge_facts(
        summary=summary,
        purchase=purchase,
        profile=profile,
        feedback_summary=feedback_summary
    )

    facts_payload = facts.model_dump()
    validate_ai_payload(facts_payload)

    try:
        response = generate_structured_response(
            system_instruction=NUDGE_SYSTEM_PROMPT,
            prompt=build_nudge_prompt(facts_payload),
            response_model=NudgeResponse,
            temperature=0.2
        )

        validated_response = validate_nudge_response(response, facts)

        return validated_response, {
            "source": "gemini",
            "fallback_used": False,
            "facts": facts_payload
        }

    except Exception as error:
        fallback_response = build_fallback_nudge(facts)

        return fallback_response, {
            "source": "fallback",
            "fallback_used": True,
            "fallback_reason": str(error),
            "facts": facts_payload
        }