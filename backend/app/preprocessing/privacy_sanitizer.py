import pandas as pd
import re
from typing import Tuple, Dict, Any

def mask_sensitive_patterns(text: str) -> str:
    """Remove or mask sensitive patterns in text."""
    if not isinstance(text, str):
        return ""
    
    # Account numbers (8+ digits)
    text = re.sub(r'\b\d{8,}\b', '****', text)
    
    # Card numbers (13-19 digits)
    text = re.sub(r'\b\d{13,19}\b', '****', text)
    
    # UPI IDs / VPAs
    text = re.sub(r'\b\w+@\w+\b', '****', text)
    
    # Phone numbers (10 digits)
    text = re.sub(r'\b\d{10}\b', '***', text)
    
    # Email addresses
    text = re.sub(r'\b[\w\.-]+@[\w\.-]+\.\w+\b', '****', text)
    
    # IFSC codes
    text = re.sub(r'\b[A-Za-z]{4}0[A-Za-z0-9]{6}\b', '****', text)
    
    # PAN-like patterns
    text = re.sub(r'\b[A-Za-z]{5}\d{4}[A-Za-z]\b', '****', text)
    
    # Aadhaar-like patterns (12 digits)
    text = re.sub(r'\b\d{12}\b', '****', text)
    
    return text

def sanitize_for_llm(df) -> tuple:
    """Sanitize data before sending to LLM."""
    # Keep only safe columns
    safe_columns = ['txn_date', 'amount', 'direction', 'merchant', 'category']
    safe_df = df[safe_columns].copy()
    
    # Sanitize merchant names
    safe_df['merchant'] = safe_df['merchant'].apply(sanitize_text)
    
    # Check for leftover sensitive patterns
    sensitive_found = False
    for col in safe_df.columns:
        if safe_df[col].astype(str).str.contains(r'\b\d{8,}\b|@\w+|[\w\.-]+@[\w\.-]+\.\w+').any():
            sensitive_found = True
            break
    
    if sensitive_found:
        raise ValueError("Sensitive patterns detected in sanitized data. Check privacy settings.")
    
    return safe_df, {
        "sensitive_data_removed": True,
        "errors": []
    }