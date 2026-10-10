import pandas as pd
import re
from typing import Tuple, Dict, Any

def parse_amount(value: Any) -> Tuple[float, str]:
    """Parse amount value and detect currency."""
    if pd.isna(value):
        return float('nan'), 'unknown'
    
    value_str = str(value).strip()
    
    # Detect currency
    currency = 'INR'
    if '₹' in value_str or 'Rs' in value_str or 'INR' in value_str:
        currency = 'INR'
    elif '$' in value_str or 'USD' in value_str:
        currency = 'USD'
    elif '€' in value_str or 'EUR' in value_str:
        currency = 'EUR'
    elif '£' in value_str or 'GBP' in value_str:
        currency = 'GBP'
    
    # Remove currency symbols and codes
    value_str = re.sub(r'[₹$€£]', '', value_str)
    value_str = re.sub(r'\b(Rs|INR|USD|EUR|GBP)\b', '', value_str, flags=re.IGNORECASE)
    
    # Remove thousands separators
    value_str = re.sub(r'(?<=\d),(?=\d{2,3}(\.|$))', '', value_str)  # Indian
    value_str = re.sub(r'(?<=\d),(?=\d{3}(\.|$))', '', value_str)     # Western
    
    # Remove spaces and non-breaking spaces
    value_str = value_str.replace(' ', '').replace('\xa0', '')
    
    # Handle negative formats
    is_negative = False
    if value_str.startswith('-'):
        is_negative = True
        value_str = value_str[1:]
    elif value_str.startswith('(') and value_str.endswith(')'):
        is_negative = True
        value_str = value_str[1:-1]
    elif value_str.endswith('-'):
        is_negative = True
        value_str = value_str[:-1]
    elif 'Dr' in value_str or 'dr' in value_str:
        is_negative = True
        value_str = re.sub(r'\s*[Dd][Rr]\s*', '', value_str)
    elif 'Cr' in value_str or 'cr' in value_str:
        value_str = re.sub(r'\s*[Cc][Rr]\s*', '', value_str)
    
    # Remove remaining non-numeric characters
    value_str = re.sub(r'[^\d.]', '', value_str)
    
    if not value_str or value_str == '.':
        return float('nan'), currency
    
    try:
        amount = float(value_str)
        if is_negative:
            amount = -amount
        return amount, currency
    except:
        return float('nan'), currency

def clean_amounts(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Clean and normalize amounts."""
    errors = []
    currency_detected = 'INR'
    
    if 'amount' in df.columns:
        amounts = df['amount'].apply(parse_amount)
        df['amount_numeric'] = amounts.apply(lambda x: x[0])
        df['currency'] = amounts.apply(lambda x: x[1])
        
        currency_counts = df['currency'].value_counts()
        if len(currency_counts) > 0:
            currency_detected = currency_counts.index[0]
        
        df['direction'] = df['amount_numeric'].apply(lambda x: 'debit' if x < 0 else 'credit')
        df['amount'] = df['amount_numeric'].abs().round(2)
        
    elif 'debit' in df.columns and 'credit' in df.columns:
        debit_amounts = df['debit'].apply(parse_amount)
        credit_amounts = df['credit'].apply(parse_amount)
        
        df['amount'] = debit_amounts.apply(lambda x: x[0]).fillna(0) + \
                      credit_amounts.apply(lambda x: x[0]).fillna(0)
        df['direction'] = df.apply(lambda row: 'debit' if row['amount'] < 0 else 'credit', axis=1)
        df['amount'] = df['amount'].abs().round(2)
        df['currency'] = 'INR'
        
    else:
        errors.append("No amount, debit, or credit columns found.")
        return df, {"errors": errors, "currency_detected": currency_detected}
    
    invalid_mask = df['amount'].isna() | (df['amount'] == 0)
    invalid_count = invalid_mask.sum()
    
    if invalid_count > 0:
        errors.append(f"{invalid_count} rows with invalid or zero amounts removed.")
    
    valid_df = df[~invalid_mask].copy()
    
    return valid_df, {
        "invalid_amounts": int(invalid_count),
        "currency_detected": currency_detected,
        "errors": errors
    }