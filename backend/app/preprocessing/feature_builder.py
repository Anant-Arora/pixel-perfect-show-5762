import pandas as pd
from .explanations import audit_debits
from typing import Any
from datetime import timedelta


def build_features(dataframe: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Build time, transaction-type, recurring, and unusual-amount features."""

    dataframe["txn_date"] = pd.to_datetime(dataframe["txn_date"])

    dataframe["day_of_week"] = dataframe["txn_date"].dt.day_name()
    dataframe["is_weekend"] = dataframe["txn_date"].dt.dayofweek.isin([5, 6])

    dataframe["time_of_month"] = dataframe["txn_date"].dt.day.apply(
        lambda day: (
            "start"
            if day <= 10
            else "mid"
            if day <= 20
            else "end"
        )
    )

    dataframe["transaction_type"] = dataframe.apply(
        infer_transaction_type,
        axis=1
    )

    recurring_merchants = find_recurring_merchants(dataframe)

    dataframe["possible_recurring"] = dataframe["merchant"].isin(
        recurring_merchants
    )

    dataframe["possible_unusual"] = find_unusual_debits(dataframe)

    recurring_candidates = build_recurring_candidates(
        dataframe,
        recurring_merchants
    )

    price_change_candidates = build_price_change_candidates(
        dataframe,
        recurring_merchants
    )

    return dataframe, {
        "debit_audit": audit_debits(dataframe),
        "recurring_candidates": recurring_candidates,
        "price_change_candidates": price_change_candidates,
        "errors": []
    }


def infer_transaction_type(row: pd.Series) -> str:
    category = str(row.get("category", "")).lower()
    description = str(row.get("description", "")).lower()
    direction = str(row.get("direction", "")).lower()
    amount = float(row.get("amount", 0))

    if direction == "credit":
        if "refund" in description:
            return "refund"
        return "income"

    if category in ["food", "groceries", "shopping"]:
        return "purchase"

    if "subscription" in description or "monthly" in description:
        return "subscription-like"

    if category in ["bills", "rent"]:
        return "bill"

    if category == "transfers":
        return "transfer"

    if "atm" in description or "cash" in description:
        return "cash_withdrawal"

    return "purchase"


def find_recurring_merchants(dataframe: pd.DataFrame) -> list[str]:
    """Find merchants with at least three similar debit transactions at monthly intervals."""

    recurring_merchants = []

    debit_data = dataframe[
        (dataframe["direction"] == "debit")
        & (dataframe["merchant"] != "Personal transfer")
    ]

    for merchant, group in debit_data.groupby("merchant"):
        if len(group) < 3:
            continue

        sorted_group = group.sort_values("txn_date")
        dates = sorted_group["txn_date"]
        amounts = sorted_group["amount"]

        if amounts.std() >= amounts.mean() * 0.30:
            continue

        intervals = dates.diff().dropna().dt.days

        if len(intervals) < 2:
            continue

        average_interval = intervals.mean()

        if 25 <= average_interval <= 35:
            recurring_merchants.append(merchant)

    return recurring_merchants


def find_unusual_debits(dataframe: pd.DataFrame) -> pd.Series:
    """Flag debit transactions above three times the average debit amount."""

    debit_data = dataframe[dataframe["direction"] == "debit"]

    if debit_data.empty:
        return pd.Series(False, index=dataframe.index)

    average_debit = debit_data["amount"].mean()
    unusual_threshold = average_debit * 3

    return dataframe.apply(
        lambda row: (
            row["direction"] == "debit"
            and row["amount"] > unusual_threshold
        ),
        axis=1
    )


def build_recurring_candidates(
    dataframe: pd.DataFrame,
    recurring_merchants: list[str]
) -> list[dict[str, Any]]:
    candidates = []

    for merchant in recurring_merchants:
        merchant_data = dataframe[
            (dataframe["merchant"] == merchant)
            & (dataframe["direction"] == "debit")
        ].sort_values("txn_date")

        if merchant_data.empty:
            continue

        typical_amount = merchant_data["amount"].mean()
        last_charge = merchant_data["txn_date"].max()

        candidates.append({
            "merchant": merchant,
            "frequency": "monthly",
            "typical_amount": round(float(typical_amount), 2),
            "last_charge": last_charge.strftime("%Y-%m-%d"),
            "next_expected": (
                last_charge + timedelta(days=30)
            ).strftime("%Y-%m-%d")
        })

    return candidates


def build_price_change_candidates(
    dataframe: pd.DataFrame,
    recurring_merchants: list[str]
) -> list[dict[str, Any]]:
    candidates = []

    for merchant in recurring_merchants:
        merchant_data = dataframe[
            (dataframe["merchant"] == merchant)
            & (dataframe["direction"] == "debit")
        ].sort_values("txn_date")

        if len(merchant_data) < 4:
            continue

        previous_amount = merchant_data["amount"].iloc[:-1].mean()
        recent_amount = merchant_data["amount"].iloc[-1]

        if previous_amount <= 0:
            continue

        change_percent = (
            (recent_amount - previous_amount) / previous_amount * 100
        )

        if abs(change_percent) > 15:
            candidates.append({
                "merchant": merchant,
                "previous_amount": round(float(previous_amount), 2),
                "recent_amount": round(float(recent_amount), 2),
                "change_percent": round(float(change_percent), 2)
            })

    return candidates
