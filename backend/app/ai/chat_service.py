from typing import Any

from app.ai.fallback import build_fallback_chat_answer
from app.ai.generate import generate_structured_response
from app.ai.prompts import CHAT_SYSTEM_PROMPT, build_chat_prompt
from app.ai.safety import validate_ai_payload
from app.preprocessing.privacy_sanitizer import safe_summary_labels
from app.schemas.ai import ChatAnswer


def create_chat_answer(
    financial_summary: dict[str, Any],
    question: str,
    profile_context: dict[str, Any] | None = None,
    feedback_summary: list[str] | None = None,
    recent_messages: list[dict[str, str]] | None = None
) -> ChatAnswer:
    """
    Create a personalized chat answer.

    Transaction-specific statements must be grounded in financial_summary.
    General educational discussion may be included separately by Gemini.
    """

    context = {
        "financial_summary": safe_summary_labels(financial_summary),
        "profile_context": profile_context or {},
        "feedback_stats": {
            "summary": feedback_summary or []
        }
    }

    validate_ai_payload(context)

    safe_recent_messages = (recent_messages or [])[-10:]
    try:
        validate_ai_payload({"question": question, "messages": safe_recent_messages})
        return generate_structured_response(
            system_instruction=CHAT_SYSTEM_PROMPT,
            prompt=build_chat_prompt(
                facts=context,
                question=question,
                recent_messages=safe_recent_messages
            ),
            response_model=ChatAnswer,
            temperature=0.35
        )
    except Exception:
        return build_fallback_chat_answer(financial_summary, question)