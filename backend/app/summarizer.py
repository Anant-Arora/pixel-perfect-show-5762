import pandas as pd
import json
from typing import Dict, Any

def create_summary(df, quality_report) -> dict:
    """Create a compact, privacy-safe summary for LLM."""
    if len(df) == 0:
        return {"error": "No transactions to summarize"}
    
    # Basic statistics
    total_debit = df[df['direction'] == 'debit']['amount'].sum()
    total_credit = df[df['direction'] == 'credit']['amount'].sum()
    avg_transaction = df['amount'].mean()
    median_transaction = df['amount'].median()
    
    # Category breakdown
    category_stats = df.groupby('category').agg({
        'amount': ['sum', 'count', 'mean']
    }).round(2)
    
    categories = []
    for cat in category_stats.index:
        categories.append({
            'category': cat,
            'total': float(category_stats.loc[cat, ('amount', 'sum')]),
            'count': int(category_stats.loc[cat, ('amount', 'count')]),
            'average': float(category_stats.loc[cat, ('amount', 'mean')]),
            'share_percent': round(float(category_stats.loc[cat, ('amount', 'sum')]) / total_debit * 100, 2) if total_debit > 0 else 0
        })
    
    # Top merchants
    merchant_stats = df.groupby('merchant').agg({
        'amount': ['sum', 'count', 'mean'],
        'txn_date': ['min', 'max']
    }).round(2)
    
    top_merchants = []
    for merchant in merchant_stats.nlargest(10, ('amount', 'sum')).index:
        top_merchants.append({
            'merchant': merchant,
            'total': float(merchant_stats.loc[merchant, ('amount', 'sum')]),
            'count': int(merchant_stats.loc[merchant, ('amount', 'count')]),
            'average': float(merchant_stats.loc[merchant, ('amount', 'mean')]),
            'first_purchase': str(merchant_stats.loc[merchant, ('txn_date', 'min')]),
            'last_purchase': str(merchant_stats.loc[merchant, ('txn_date', 'max')])
        })
    
    # Monthly totals
    monthly = df.groupby(df['txn_date'].dt.to_period('M')).agg({'amount': 'sum'})
    
    monthly_totals = []
    for period in monthly.index:
        monthly_totals.append({
            'month': str(period),
            'total': float(monthly.loc[period, 'amount'])
        })
    
    # Build summary
    summary = {
        'date_range': {
            'from': str(df['txn_date'].min()),
            'to': str(df['txn_date'].max())
        },
        'transaction_count': len(df),
        'total_debit': round(float(total_debit), 2),
        'total_credit': round(float(total_credit), 2),
        'average_transaction': round(float(average_transaction), 2),
        'median_transaction': round(float(median_transaction), 2),
        'categories': categories,
        'top_merchants': top_merchants,
        'monthly_totals': monthly_totals,
        'data_quality': quality_report,
        'recurring_candidates': quality_report.get('recurring_candidates', []),
        'price_changes': quality_report.get('price_change_candidates', [])
    }
    
    return summary