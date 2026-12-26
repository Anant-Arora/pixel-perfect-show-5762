import json
import re
from typing import Any


FORBIDDEN_FIELD_NAMES = {
    "description",
    "raw_description",
    "narration",
    "account_number",
    "account_no",
    "card_number",
    "card_no",
    "phone",
    "phone_number",
    "email",
    "upi_id",
    "vpa",
    "ifsc",
    "pan",
    "aadhaar",
    "source_reference"
}

EMAIL_PATTERN = re.compile(
    r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"
)

UPI_PATTERN = re.compile(
    r"\b[A-Za-z0-9._-]{2,}@[A-Za-z0-9._-]{2,}\b"
)

LONG_DIGIT_PATTERN = re.compile(
    r"(?<!\d)\d{8,}(?!\d)"
)


def validate_gemini_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """
    Validate that a final Gemini payload contains no prohibited fields
    or obvious sensitive-data patterns.
    """

    if not isinstance(payload, dict):
        raise ValueError("Gemini payload must be a JSON object.")

    found_forbidden_fields: list[str] = []

    def inspect_object(value: Any) -> None:
        if isinstance(value, dict):
            for key, nested_value in value.items():
                normalized_key = str(key).strip().lower()

                if normalized_key in FORBIDDEN_FIELD_NAMES:
                    found_forbidden_fields.append(normalized_key)

                inspect_object(nested_value)

        elif isinstance(value, list):
            for item in value:
                inspect_object(item)

    inspect_object(payload)

    if found_forbidden_fields:
        unique_fields = ", ".join(sorted(set(found_forbidden_fields)))
        raise ValueError(
            "Unsafe Gemini payload: forbidden field(s) found: "
            + unique_fields
        )

    serialized_payload = json.dumps(
        payload,
        ensure_ascii=False,
        default=str
    )

    if EMAIL_PATTERN.search(serialized_payload):
        raise ValueError(
            "Unsafe Gemini payload: an email-like value was detected."
        )

    if UPI_PATTERN.search(serialized_payload):
        raise ValueError(
            "Unsafe Gemini payload: a UPI-ID-like value was detected."
        )

    if LONG_DIGIT_PATTERN.search(serialized_payload):
        raise ValueError(
            "Unsafe Gemini payload: a long digit sequence was detected."
        )

    return {
        "privacy_check_passed": True,
        "raw_narration_excluded": True,
        "sensitive_fields_excluded": True,
        "errors": []
    }

def safe_summary_labels(summary: dict[str, Any]) -> dict[str, Any]:
    """Unknown merchant labels can be free text extracted from narration."""
    from app.preprocessing.merchant_normalizer import load_merchant_dict

    allowed = set(load_merchant_dict()) | {"Personal transfer"}

    def clean(value: Any) -> Any:
        if isinstance(value, list):
            return [clean(item) for item in value]
        if isinstance(value, dict):
            result = {}
            for key, item in value.items():
                if str(key).strip().lower() == "merchant":
                    result[key] = item if isinstance(item, str) and item in allowed else "Unknown"
                else:
                    result[key] = clean(item)
            return result
        return value

    return clean(summary)
