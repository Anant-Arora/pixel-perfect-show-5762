from typing import Any

from app.ai.fallback import build_fallback_spending_analysis
from app.ai.generate import generate_structured_response
from app.ai.prompts import ANALYSIS_SYSTEM_PROMPT, build_analysis_prompt
from app.ai.safety import validate_ai_payload
from app.preprocessing.privacy_sanitizer import safe_summary_labels
from app.schemas.ai import SpendingAnalysis


def create_spending_analysis(
    financial_summary: dict[str, Any],
    profile_context: dict[str, Any] | None = None,
    feedback_summary: list[str] | None = None
) -> SpendingAnalysis:
    """Create cautious, summary-based spending observations."""

    context = {
        "financial_summary": safe_summary_labels(financial_summary),
        "profile_context": profile_context or {},
        "feedback_stats": {
            "summary": feedback_summary or []
        }
    }

    validate_ai_payload(context)

    try:
        return generate_structured_response(
            system_instruction=ANALYSIS_SYSTEM_PROMPT,
            prompt=build_analysis_prompt(context),
            response_model=SpendingAnalysis,
            temperature=0.25
        )
    except Exception:
        return build_fallback_spending_analysis(financial_summary)