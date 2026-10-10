import pandas as pd
import re
from typing import Any, Tuple, Dict


def parse_amount(value: Any) -> Tuple[float, str]:
    """Parse a text amount and detect its currency."""

    if pd.isna(value):
        return float("nan"), "unknown"

    value_str = str(value).strip()

    currency = "INR"

    if "₹" in value_str or "Rs" in value_str or "INR" in value_str:
        currency = "INR"
    elif "$" in value_str or "USD" in value_str:
        currency = "USD"
    elif "€" in value_str or "EUR" in value_str:
        currency = "EUR"
    elif "£" in value_str or "GBP" in value_str:
        currency = "GBP"

    value_str = re.sub(r"[₹$€£]", "", value_str)
    value_str = re.sub(
        r"\b(Rs|INR|USD|EUR|GBP)\b",
        "",
        value_str,
        flags=re.IGNORECASE
    )

    # Remove Indian and Western thousands separators.
    value_str = re.sub(r"(?<=\d),(?=\d{2,3}(?:\.|$))", "", value_str)
    value_str = re.sub(r"(?<=\d),(?=\d{3}(?:\.|$))", "", value_str)

    value_str = value_str.replace(" ", "").replace("\xa0", "")

    is_negative = False

    if value_str.startswith("-"):
        is_negative = True
        value_str = value_str[1:]
    elif value_str.startswith("(") and value_str.endswith(")"):
        is_negative = True
        value_str = value_str[1:-1]
    elif value_str.endswith("-"):
        is_negative = True
        value_str = value_str[:-1]
    elif re.search(r"\bDr\b", value_str, flags=re.IGNORECASE):
        is_negative = True
        value_str = re.sub(r"\s*Dr\s*", "", value_str, flags=re.IGNORECASE)
    elif re.search(r"\bCr\b", value_str, flags=re.IGNORECASE):
        value_str = re.sub(r"\s*Cr\s*", "", value_str, flags=re.IGNORECASE)

    value_str = re.sub(r"[^\d.]", "", value_str)

    if not value_str or value_str == ".":
        return float("nan"), currency

    try:
        amount = float(value_str)

        if is_negative:
            amount = -amount

        return amount, currency
    except ValueError:
        return float("nan"), currency


def clean_amounts(dataframe: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    """
    Normalize transaction amounts.

    Supports:
    1. A single signed amount column.
    2. Separate debit and credit columns.
    """

    errors = []
    currency_detected = "INR"

    if "amount" in dataframe.columns:
        parsed_amounts = dataframe["amount"].apply(parse_amount)

        dataframe["amount_numeric"] = parsed_amounts.apply(
            lambda parsed: parsed[0]
        )
        dataframe["currency"] = parsed_amounts.apply(
            lambda parsed: parsed[1]
        )

        currency_counts = dataframe["currency"].value_counts()

        if not currency_counts.empty:
            currency_detected = currency_counts.index[0]

        dataframe["direction"] = dataframe["amount_numeric"].apply(
            lambda amount: "debit" if amount < 0 else "credit"
        )
        dataframe["amount"] = (
            dataframe["amount_numeric"].abs().round(2)
        )

    elif "debit" in dataframe.columns and "credit" in dataframe.columns:
        parsed_debit = dataframe["debit"].apply(parse_amount)
        parsed_credit = dataframe["credit"].apply(parse_amount)

        debit_values = parsed_debit.apply(lambda parsed: parsed[0])
        credit_values = parsed_credit.apply(lambda parsed: parsed[0])

        dataframe["amount"] = debit_values.fillna(0) + credit_values.fillna(0)

        dataframe["direction"] = dataframe.apply(
            lambda row: (
                "debit"
                if row["debit"] not in [None, "", float("nan")]
                and not pd.isna(row["debit"])
                else "credit"
            ),
            axis=1
        )

        dataframe["amount"] = dataframe["amount"].abs().round(2)
        dataframe["currency"] = "INR"

    else:
        return dataframe, {
            "valid": False,
            "errors": ["No amount, debit, or credit column was found."],
            "currency_detected": currency_detected
        }

    invalid_mask = (
        dataframe["amount"].isna()
        | (dataframe["amount"] <= 0)
    )

    invalid_count = int(invalid_mask.sum())

    if invalid_count > 0:
        errors.append(
            f"{invalid_count} rows had invalid or zero amounts and were removed."
        )

    valid_dataframe = dataframe[~invalid_mask].copy()

    return valid_dataframe, {
        "valid": not valid_dataframe.empty,
        "invalid_amounts": invalid_count,
        "currency_detected": currency_detected,
        "errors": errors
    }