import pandas as pd
import re
import unicodedata
from typing import Tuple, Dict, Any

def normalize_unicode(text: str) -> str:
    """Normalize Unicode characters."""
    if pd.isna(text):
        return ""
    return unicodedata.normalize('NFKC', str(text))

def clean_description(text: str) -> str:
    """Clean description text."""
    if pd.isna(text):
        return "Unknown"
    
    text = normalize_unicode(text)
    text = text.strip()
    text = re.sub(r'\s+', ' ', text)
    text = text.title()
    
    # Remove control characters
    text = ''.join(c for c in text if unicodedata.category(c)[0] != 'C')
    
    return text if text else "Unknown"

def clean_text(df: pd.DataFrame, median_amount: float = None) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Clean text and handle missing values."""
    errors = []
    
    if 'description' in df.columns:
        df['description'] = df['description'].apply(clean_description)
    else:
        df['description'] = "Unknown"
        errors.append("Description column missing, set to 'Unknown'.")
    
    imputed_count = 0
    if 'amount' in df.columns and median_amount is not None:
        missing_mask = df['amount'].isna()
        imputed_count = missing_mask.sum()
        if imputed_count > 0:
            df.loc[missing_mask, 'amount'] = median_amount
            df.loc[missing_mask, 'amount_imputed'] = True
            errors.append(f"{imputed_count} amounts imputed using median.")
    
    if 'txn_date' in df.columns:
        missing_date_mask = df['txn_date'].isna()
        missing_date_count = missing_date_mask.sum()
        if missing_date_count > 0:
            errors.append(f"{missing_date_count} rows with missing dates removed.")
            df = df[~missing_date_mask].copy()
    
    return df, {
        "imputed_amounts": int(imputed_count),
        "errors": errors
    }