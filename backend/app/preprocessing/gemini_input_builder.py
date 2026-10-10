import pandas as pd
from typing import Any


FINAL_COLUMNS = [
    "txn_date",
    "amount",
    "direction",
    "merchant",
    "category",
    "transaction_type",
    "day_of_week",
    "is_weekend",
    "time_of_month",
    "possible_recurring",
    "possible_unusual",
]


def build_gemini_input(dataframe: pd.DataFrame) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """
    Prepare the final privacy-safe transaction records for Gemini.

    This function does not call Gemini.
    It only selects and validates normalized fields.
    """

    missing_columns = [
        column for column in FINAL_COLUMNS
        if column not in dataframe.columns
    ]

    if missing_columns:
        raise ValueError(
            "Cannot prepare Gemini input. Missing columns: "
            + ", ".join(missing_columns)
        )

    safe_dataframe = dataframe[FINAL_COLUMNS].copy()

    # Convert pandas types to JSON-safe Python types
    safe_dataframe["txn_date"] = safe_dataframe["txn_date"].astype(str)
    safe_dataframe["amount"] = safe_dataframe["amount"].astype(float).round(2)
    safe_dataframe["direction"] = safe_dataframe["direction"].astype(str)
    safe_dataframe["merchant"] = safe_dataframe["merchant"].fillna("Unknown").astype(str)
    safe_dataframe["category"] = safe_dataframe["category"].fillna("Other").astype(str)
    safe_dataframe["transaction_type"] = safe_dataframe["transaction_type"].fillna("purchase").astype(str)
    safe_dataframe["day_of_week"] = safe_dataframe["day_of_week"].astype(str)
    safe_dataframe["is_weekend"] = safe_dataframe["is_weekend"].astype(bool)
    safe_dataframe["time_of_month"] = safe_dataframe["time_of_month"].astype(str)
    safe_dataframe["possible_recurring"] = safe_dataframe["possible_recurring"].fillna(False).astype(bool)
    safe_dataframe["possible_unusual"] = safe_dataframe["possible_unusual"].fillna(False).astype(bool)

    transactions = safe_dataframe.to_dict(orient="records")

    return transactions, {
        "transaction_count": len(transactions),
        "fields_sent": FINAL_COLUMNS,
        "raw_narration_excluded": True,
        "sensitive_fields_excluded": True,
        "errors": []
    }