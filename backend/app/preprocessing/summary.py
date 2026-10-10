from typing import Any

import pandas as pd


def _json_number(value: Any) -> float:
    return round(float(value), 2)


def create_summary(
    dataframe: pd.DataFrame,
    quality_report: dict[str, Any] | None = None,
    recurring_candidates: list[dict[str, Any]] | None = None,
    price_change_candidates: list[dict[str, Any]] | None = None,
    top_merchant_limit: int = 10
) -> dict[str, Any]:
    """Create a compact, JSON-safe financial summary from cleaned transactions."""

    if dataframe.empty:
        return {
            "status": "no_data",
            "message": "No valid transactions were found."
        }

    required_columns = {"txn_date", "amount", "direction", "merchant", "category"}
    missing_columns = sorted(required_columns - set(dataframe.columns))

    if missing_columns:
        raise ValueError(
            "Cannot create summary. Missing columns: "
            + ", ".join(missing_columns)
        )

    data = dataframe.copy()
    data["txn_date"] = pd.to_datetime(data["txn_date"], errors="coerce")
    data["amount"] = pd.to_numeric(data["amount"], errors="coerce")
    data = data.dropna(subset=["txn_date", "amount"]).copy()

    if data.empty:
        return {
            "status": "no_data",
            "message": "No valid dated transactions were found."
        }

    if "amount_imputed" not in data.columns:
        data["amount_imputed"] = False

    data["amount_imputed"] = data["amount_imputed"].fillna(False).astype(bool)
    data["direction"] = data["direction"].fillna("unknown").astype(str).str.lower()
    data["category"] = data["category"].fillna("Other").astype(str)
    data["merchant"] = data["merchant"].fillna("Unknown").astype(str)

    if "transaction_type" in data.columns:
        transaction_type = data["transaction_type"].fillna("").astype(str).str.lower()
    else:
        transaction_type = pd.Series("", index=data.index)

    expense_data = data[
        (data["direction"] == "debit")
        & (~data["amount_imputed"])
    ].copy()

    credit_data = data[
        (data["direction"] == "credit")
        & (~data["amount_imputed"])
    ].copy()

    refund_mask = (
        transaction_type.loc[credit_data.index].eq("refund")
        | credit_data["category"].str.lower().eq("refund")
    )

    refunds = credit_data.loc[refund_mask].copy()
    income = credit_data.loc[~refund_mask].copy()

    total_spending = expense_data["amount"].sum()
    total_income = income["amount"].sum()
    total_refunds = refunds["amount"].sum()

    months_available = int(data["txn_date"].dt.to_period("M").nunique())

    category_grouped = (
        expense_data.groupby("category", dropna=False)
        .agg(
            total_spend=("amount", "sum"),
            transaction_count=("amount", "count")
        )
        .sort_values("total_spend", ascending=False)
    )

    categories: list[dict[str, Any]] = []

    for category, row in category_grouped.iterrows():
        category_total = float(row["total_spend"])

        categories.append({
            "category": "Other" if pd.isna(category) else str(category),
            "total_spend": _json_number(category_total),
            "transaction_count": int(row["transaction_count"]),
            "spend_share_percent": (
                _json_number(category_total / total_spending * 100)
                if total_spending > 0
                else 0.0
            )
        })

    merchant_grouped = (
        expense_data.groupby("merchant", dropna=False)
        .agg(
            total_spend=("amount", "sum"),
            transaction_count=("amount", "count"),
            average_spend=("amount", "mean"),
            first_purchase_date=("txn_date", "min"),
            last_purchase_date=("txn_date", "max")
        )
        .sort_values("total_spend", ascending=False)
        .head(top_merchant_limit)
    )

    top_merchants: list[dict[str, Any]] = []

    for merchant, row in merchant_grouped.iterrows():
        top_merchants.append({
            "merchant": "Unknown" if pd.isna(merchant) else str(merchant),
            "total_spend": _json_number(row["total_spend"]),
            "transaction_count": int(row["transaction_count"]),
            "average_spend": _json_number(row["average_spend"]),
            "first_purchase_date": row["first_purchase_date"].strftime("%Y-%m-%d"),
            "last_purchase_date": row["last_purchase_date"].strftime("%Y-%m-%d")
        })

    monthly_expenses = (
        expense_data.assign(
            month=expense_data["txn_date"].dt.to_period("M").astype(str)
        )
        .groupby("month")
        .agg(total_spending=("amount", "sum"))
    )

    monthly_income = (
        income.assign(
            month=income["txn_date"].dt.to_period("M").astype(str)
        )
        .groupby("month")
        .agg(total_income=("amount", "sum"))
    )

    monthly_totals: list[dict[str, Any]] = []

    for month in sorted(set(monthly_expenses.index) | set(monthly_income.index)):
        monthly_totals.append({
            "month": str(month),
            "total_spending": _json_number(
                monthly_expenses.loc[month, "total_spending"]
                if month in monthly_expenses.index
                else 0
            ),
            "total_income": _json_number(
                monthly_income.loc[month, "total_income"]
                if month in monthly_income.index
                else 0
            )
        })

    latest_date = data["txn_date"].max()
    repeat_purchase_checks: list[dict[str, Any]] = []

    for merchant, group in expense_data.groupby("merchant"):
        last_purchase = group["txn_date"].max()

        purchases_last_30_days = int(
            (group["txn_date"] >= latest_date - pd.Timedelta(days=30)).sum()
        )
        purchases_last_90_days = int(
            (group["txn_date"] >= latest_date - pd.Timedelta(days=90)).sum()
        )
        purchases_last_365_days = int(
            (group["txn_date"] >= latest_date - pd.Timedelta(days=365)).sum()
        )

        if purchases_last_365_days >= 2:
            repeat_purchase_checks.append({
                "merchant": "Unknown" if pd.isna(merchant) else str(merchant),
                "purchases_last_30_days": purchases_last_30_days,
                "purchases_last_90_days": purchases_last_90_days,
                "purchases_last_365_days": purchases_last_365_days,
                "last_purchase_date": last_purchase.strftime("%Y-%m-%d")
            })

    repeat_purchase_checks.sort(
        key=lambda item: (
            item["purchases_last_30_days"],
            item["purchases_last_90_days"]
        ),
        reverse=True
    )

    unusual_amounts: list[dict[str, Any]] = []

    if "possible_unusual" in expense_data.columns:
        unusual_rows = expense_data[
            expense_data["possible_unusual"].fillna(False).astype(bool)
        ]

        for _, row in unusual_rows.iterrows():
            unusual_amounts.append({
                "date": row["txn_date"].strftime("%Y-%m-%d"),
                "merchant": str(row["merchant"]),
                "category": str(row["category"]),
                "amount": _json_number(row["amount"])
            })

    quality_report = quality_report or {}

    loader_report = quality_report.get("loader", {})
    date_report = quality_report.get("date_cleaner", {})
    amount_report = quality_report.get("amount_cleaner", {})
    text_report = quality_report.get("text_cleaner", {})
    merchant_report = quality_report.get("merchant_normalizer", {})
    dedupe_report = quality_report.get("deduplicator", {})

    data_quality = {
        "rows_found": int(loader_report.get("original_rows", len(dataframe))),
        "rows_accepted": int(len(data)),
        "rows_rejected": int(len(dataframe) - len(data)),
        "invalid_dates": int(date_report.get("invalid_dates", 0)),
        "implausible_dates": int(date_report.get("implausible_dates", 0)),
        "invalid_amounts": int(amount_report.get("invalid_amounts", 0)),
        "amounts_imputed": int(text_report.get("imputed_amounts", 0)),
        "duplicates_removed": int(
            dedupe_report.get("exact_duplicates_removed", 0)
        ),
        "possible_duplicates_flagged": int(
            dedupe_report.get("possible_duplicates_flagged", 0)
        ),
        "unmatched_merchants": int(
            merchant_report.get("unmatched_merchants", 0)
        ),
        "merchant_coverage_percent": merchant_report.get(
            "merchant_coverage_percent",
            None
        )
    }

    return {
        "status": "ok",
        "analysis_period": {
            "from": data["txn_date"].min().strftime("%Y-%m-%d"),
            "to": data["txn_date"].max().strftime("%Y-%m-%d"),
            "months_available": months_available,
            "month_over_month_comparison_available": months_available >= 2
        },
        "overview": {
            "transaction_count": int(len(data)),
            "expense_transaction_count": int(len(expense_data)),
            "income_transaction_count": int(len(income)),
            "refund_transaction_count": int(len(refunds)),
            "total_spending": _json_number(total_spending),
            "total_income": _json_number(total_income),
            "total_refunds": _json_number(total_refunds),
            "net_cash_flow": _json_number(
                total_income + total_refunds - total_spending
            ),
            "average_expense": (
                _json_number(expense_data["amount"].mean())
                if not expense_data.empty
                else 0.0
            ),
            "median_expense": (
                _json_number(expense_data["amount"].median())
                if not expense_data.empty
                else 0.0
            )
        },
        "categories": categories,
        "top_merchants": top_merchants,
        "monthly_totals": monthly_totals,
        "repeat_purchase_checks": repeat_purchase_checks,
        "recurring_candidates": recurring_candidates or [],
        "price_change_candidates": price_change_candidates or [],
        "unusual_amounts": unusual_amounts,
        "data_quality": data_quality
    }