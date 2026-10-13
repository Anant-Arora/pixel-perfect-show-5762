OUT_OF_SCOPE_RESPONSE = (
    "I can answer questions about the transaction data you uploaded, "
    "but I do not have enough information to answer that question."
)

SENSITIVE_FIELD_NAMES = {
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
    "source_reference",
    "balance"
}

ALLOWED_NUDGE_VERDICTS = {
    "go_ahead",
    "think_twice",
    "skip"
}

ALLOWED_CONFIDENCE_LEVELS = {
    "low",
    "medium",
    "high"
}