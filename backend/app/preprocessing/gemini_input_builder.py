import json
from typing import Any

from app.preprocessing.privacy_sanitizer import safe_summary_labels, validate_gemini_payload


GEMINI_PAYLOAD_FIELDS = [
    "schema_version",
    "analysis_period",
    "overview",
    "categories",
    "top_merchants",
    "monthly_totals",
    "repeat_purchase_checks",
    "recurring_candidates",
    "price_change_candidates",
    "unusual_amounts",
    "data_quality"
]


def build_gemini_input(
    summary: dict[str, Any],
    max_characters: int = 12_000
) -> tuple[dict[str, Any], dict[str, Any]]:
    """
    Build a compact, privacy-checked facts-only JSON payload for Gemini.

    The input must be a financial summary, not row-level transactions.
    """

    if not isinstance(summary, dict):
        raise ValueError("Gemini input must be built from a summary object.")

    if summary.get("status") != "ok":
        raise ValueError(
            "Cannot build Gemini input because the summary is not valid."
        )

    payload = {
        "schema_version": "1.0",
        "analysis_period": summary.get("analysis_period", {}),
        "overview": summary.get("overview", {}),
        "categories": summary.get("categories", []),
        "top_merchants": summary.get("top_merchants", []),
        "monthly_totals": summary.get("monthly_totals", []),
        "repeat_purchase_checks": summary.get(
            "repeat_purchase_checks",
            []
        ),
        "recurring_candidates": summary.get("recurring_candidates", []),
        "price_change_candidates": summary.get(
            "price_change_candidates",
            []
        ),
        "unusual_amounts": summary.get("unusual_amounts", []),
        "data_quality": summary.get("data_quality", {})
    }

    payload = safe_summary_labels(payload)
    privacy_report = validate_gemini_payload(payload)

    serialized_payload = json.dumps(
        payload,
        ensure_ascii=False,
        separators=(",", ":"),
        default=str
    )

    character_count = len(serialized_payload)

    if character_count > max_characters:
        raise ValueError(
            "Gemini payload is too large: "
            f"{character_count} characters exceeds {max_characters}."
        )

    return payload, {
        "payload_type": "summary_facts_only",
        "fields_sent": GEMINI_PAYLOAD_FIELDS,
        "character_count": character_count,
        "approximate_token_budget": round(character_count / 4),
        **privacy_report
    }