import json
import re
from typing import Any

from app.ai.constants import SENSITIVE_FIELD_NAMES


EMAIL_PATTERN = re.compile(
    r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"
)

UPI_PATTERN = re.compile(
    r"\b[A-Za-z0-9._-]{2,}@[A-Za-z0-9._-]{2,}\b"
)

LONG_DIGIT_PATTERN = re.compile(
    r"(?<!\d)\d{8,}(?!\d)"
)


def validate_ai_payload(payload: dict[str, Any]) -> None:
    """Raise ValueError if a Gemini payload contains unsafe fields or values."""

    forbidden_fields: list[str] = []

    def inspect(value: Any) -> None:
        if isinstance(value, dict):
            for key, nested_value in value.items():
                normalized_key = str(key).strip().lower()

                if normalized_key in SENSITIVE_FIELD_NAMES:
                    forbidden_fields.append(normalized_key)

                inspect(nested_value)

        elif isinstance(value, list):
            for item in value:
                inspect(item)

    inspect(payload)

    if forbidden_fields:
        raise ValueError(
            "AI payload contains forbidden fields: "
            + ", ".join(sorted(set(forbidden_fields)))
        )

    serialized = json.dumps(payload, ensure_ascii=False, default=str)

    if re.search(r"(?i)\bbearer\s+|\b(?:password|otp|pin)\s*[:=]|(?:\d[ -]?){12,19}", serialized):
        raise ValueError("Sensitive identifier.")

    if EMAIL_PATTERN.search(serialized):
        raise ValueError("AI payload contains an email-like value.")

    if UPI_PATTERN.search(serialized):
        raise ValueError("AI payload contains a UPI-like value.")

    if LONG_DIGIT_PATTERN.search(serialized):
        raise ValueError("AI payload contains a long digit sequence.")