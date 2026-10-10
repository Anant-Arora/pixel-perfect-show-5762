import pandas as pd
from typing import Tuple, Dict, Any
from datetime import datetime, timedelta

def build_features(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Build derived features."""
    df['txn_date'] = pd.to_datetime(df['txn_date'])
    df['year'] = df['txn_date'].dt.year
    df['month'] = df['txn_date'].dt.month
    df['month_label'] = df['txn_date'].dt.month_name()
    df['week'] = df['txn_date'].dt.isocalendar().week
    df['day_of_week'] = df['txn_date'].dt.dayofweek
    df['is_weekend'] = df['day_of_week'].isin([5, 6])
    
    def time_of_month(day):
        if day <= 10:
            return 'start'
        elif day <= 20:
            return 'mid'
        else:
            return 'end'
    
    df['time_of_month'] = df['txn_date'].dt.day.apply(time_of_month)
    
    def infer_transaction_type(row):
        category = row.get('category', '').lower()
        description = row.get('description', '').lower()
        amount = row.get('amount', 0)
        
        if row.get('direction') == 'credit':
            if 'refund' in description:
                return 'refund'
            return 'income'
        
        if category in ['food', 'groceries', 'shopping']:
            if amount < 500:
                return 'purchase'
        
        if 'subscription' in description or 'monthly' in description:
            return 'subscription-like'
        
        if category in ['bills', 'rent']:
            return 'bill'
        
        if category == 'transfers':
            return 'transfer'
        
        if 'atm' in description or 'cash' in description:
            return 'cash withdrawal'
        
        return 'purchase'
    
    df['transaction_type'] = df.apply(infer_transaction_type, axis=1)
    
    # Recurring payment detection
    recurring_candidates = []
    if len(df) > 0:
        merchant_groups = df.groupby('merchant')
        for merchant, group in merchant_groups:
            if len(group) >= 3:
                dates = group['txn_date'].sort_values()
                if len(dates) >= 3:
                    amounts = group['amount'].mean()
                    amount_std = group['amount'].std()
                    if amount_std < amounts * 0.3:
                        intervals = (dates.diff().dropna().dt.days)
                        if len(intervals) >= 2:
                            avg_interval = intervals.mean()
                            if 25 <= avg_interval <= 35:
                                recurring_candidates.append({
                                    'merchant': merchant,
                                    'frequency': 'monthly',
                                    'typical_amount': round(amounts, 2),
                                    'last_charge': dates.max().strftime('%Y-%m-%d'),
                                    'next_expected': (dates.max() + timedelta(days=30)).strftime('%Y-%m-%d')
                                })
    
    df['recurring_candidate'] = df['merchant'].isin([c['merchant'] for c in recurring_candidates])
    
    # Price change detection
    price_change_candidates = []
    for candidate in recurring_candidates:
        merchant_data = df[df['merchant'] == candidate['merchant']]
        if len(merchant_data) >= 4:
            recent = merchant_data.tail(1)['amount'].iloc[0]
            previous_avg = merchant_data.head(3)['amount'].mean()
            if abs(recent - previous_avg) / previous_avg > 0.15:
                price_change_candidates.append({
                    'merchant': candidate['merchant'],
                    'previous_avg': round(previous_avg, 2),
                    'recent_amount': round(recent, 2),
                    'change_percent': round((recent - previous_avg) / previous_avg * 100, 2)
                })
    
    return df, {
        "recurring_candidates": recurring_candidates,
        "price_change_candidates": price_change_candidates,
        "errors": []
    }