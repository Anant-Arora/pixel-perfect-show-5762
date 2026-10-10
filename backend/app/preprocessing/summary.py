import pandas as pd
from typing import Any

def create_summary(
    df,
    recurring_repetitions: list[dict[str, any]],
    quality_report: dict[str, any]
) -> dict[str, any]:
    """Create a compact, privacy-safe summary for Gemini."""
    
    if df.empty:
        return {
            "status": "no_data",
            "message": "No valid transactions were found."
        }
    
    debit_df = df[df["direction"] == "debit"]
    credit_df = df[df["direction"] == "credit"]
    
    total_debit = float(debit_df["amount"].sum())
    total_credit = float(credit_df["amount"].sum())
    
    category_summary = (
        debit_df.groupby("category", dropna=False)
        .agg(
            total_spent=("amount", "sum"),
            transaction_count=("amount", "count"),
            average_amount=("amount", "mean")
        )
        .round(2)
        .sort_values("total_spent", ascending=False)
    )
    
    category_breakdown = []
    for category, row in category_summary.iterrows():
        category_breakdown.append({
            "category": category,
            "total_spent": float(row["total_spent"]),
            "transaction_count": int(row["transaction_count"]),
            "share_of_debit_percent": (
                round(float(row["total_spent"]) / total_debit * 100, 2)
                if total_debit > 0 else 0.0
            )
        })
    
    merchant_summary = (
        debit_df.groupby("merchant", dropna=False)
        .agg(
            total_spent=("amount", "sum"),
            transaction_count=("amount", "count"),
            average_amount=("amount", "mean"),
            first_transaction=("calendar_date", "min"),
            last_transaction=("calendar_date", "max")
        )
        .round(2)
        .sort_values("total_spent", ascending=False)
        .head(max_merchants)
    )
    
    top_merchants = []
    for merchant, row in merchant_summary.iterrows():
        top_merchants.append({
            "merchant": merchant,
            "total_spent": float(row["total_spent"]),
            "transaction_count": int(row["transaction_count"]),
            "average_amount": float(row["average_amount"]),
            "first_transaction": str(row["first_transaction"]),
            "last_transaction": str(row["last_transaction"])
        })
    
    monthly_summary = (
        debit_df.assign(month=debit_df["debit_date"].dt.to_period("M").astype(str))
        .groupby("month")
        .agg(total_spent=("amount", "sum"))
        .round(2)
    )
    
    monthly_trends = []
    for month, row in monthly_summary.iterrows():
        monthly_trends.append({
            "month": month,
            "total_spent": float(row["total_spent"])
        })
    
    summary = {
        "date_range": {
            "start_date": str(debit_df["calendar_date"].min().date()),
            "end_date": str(debit_df["calendar_date"].max().date())
        },
        "overview": {
            "transaction_count": int(len(debit_df)),
            "total_debit": round(total_debit, 2),
            "total_credit": round(total_credit, 2),
            "average_debit_amount": (
                round(float(debit_df["amount"].mean()), 2)
                if not debit_df.empty else 0.0
            ),
            "median_debit_amount": (
                round(float(debit_df["amount"].median()), 2)
                if not debit_df.empty else 0.0
            )
        },
        "category_breakdown": category_breakdown,
        "top_merchants": top_merchants,
        "monthly_trends": monthly_trends,
        "recurring_payment_candidates": recurring_candidates,
        "price_change_candidates": price_change_candidates,
        "unusual_transaction_candidates": [
            {
                "date": str(row["calendar_date"].date()),
                "merchant": row["merchant"],
                "category": row["category"],
                "amount": float(row["amount"])
            }
            for _, row in debit_df[debit_df["unusual_amount"] == True].iterrows()
        ],
        "data_quality": {
            "total_rows_found": total_rows_found,
            "accepted_rows": int(len(debit_df)),
            "rejected_rows": int(rejected_rows),
            "amounts_imputed": int(imputed_count),
            "unmatched_merchants": int(unmatched_merchants),
            "notes": quality_notes
        }
    }
    
    return summary