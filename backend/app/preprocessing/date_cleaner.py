import pandas as pd
import re
from typing import Tuple, Dict, Any

def parse_date_string(date_str: str, day_first: bool = True) -> pd.Timestamp:
    """Parse date string to pandas Timestamp."""
    if pd.isna(date_str):
        return pd.NaT
    
    date_str = str(date_str).strip()
    date_str = re.sub(r'\s+\d{1,2}:\d{2}(:\d{2})?(\.\d+)?$', '', date_str)
    
    try:
        parsed = pd.to_datetime(date_str, dayfirst=day_first, format='mixed', errors='coerce')
        return parsed
    except:
        return pd.NaT

def resolve_date_ambiguity(dates: pd.Series) -> bool:
    """Resolve DD/MM vs MM/DD ambiguity."""
    day_first = True
    
    for date_str in dates.dropna():
        match = re.match(r'(\d{1,2})[/\-](\d{1,2})[/\-](\d{2,4})', str(date_str))
        if match:
            first, second = int(match.group(1)), int(match.group(2))
            if first > 12 and second <= 12:
                day_first = True
                break
            elif second > 12 and first <= 12:
                day_first = False
                break
    
    return day_first

def clean_dates(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Clean and normalize dates."""
    if 'date' not in df.columns:
        return df, {"errors": ["No date column found"], "date_range": None, "day_first_assumption": None}
    
    day_first = resolve_date_ambiguity(df['date'])
    
    df['txn_date'] = df['date'].apply(lambda x: parse_date_string(x, day_first))
    
    invalid_mask = df['txn_date'].isna()
    invalid_count = invalid_mask.sum()
    
    valid_df = df[~invalid_mask].copy()
    
    if len(valid_df) > 0:
        min_date = valid_df['txn_date'].min()
        max_date = valid_df['txn_date'].max()
        
        implausible_mask = (valid_df['txn_date'] < pd.Timestamp('2000-01-01')) | \
                          (valid_df['txn_date'] > pd.Timestamp('2030-12-31'))
        implausible_count = implausible_mask.sum()
        
        valid_df = valid_df[~implausible_mask]
        
        date_range = {
            "from": min_date.strftime('%Y-%m-%d'),
            "to": max_date.strftime('%Y-%m-%d')
        }
    else:
        date_range = None
        implausible_count = 0
    
    valid_df['txn_date'] = valid_df['txn_date'].dt.strftime('%Y-%m-%d')
    
    errors = []
    if invalid_count > 0:
        errors.append(f"{invalid_count} rows with unparseable dates removed.")
    if implausible_count > 0:
        errors.append(f"{implausible_count} rows with implausible dates removed.")
    
    return valid_df, {
        "invalid_dates": int(invalid_count),
        "implausible_dates": int(implausible_count),
        "date_range": date_range,
        "day_first_assumption": day_first,
        "errors": errors
    }