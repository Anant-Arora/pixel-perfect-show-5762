import pandas as pd
import re
import json
from pathlib import Path
from rapidfuzz import process, fuzz
from typing import Tuple, Dict, Any, List

def load_merchant_dict() -> Dict[str, List[str]]:
    """Load merchant dictionary configuration."""
    config_path = Path(__file__).parent.parent / "config" / "merchant_dict.json"
    with open(config_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def extract_merchant_from_text(text: str) -> str:
    """Extract clean merchant name from narration."""
    text = re.sub(r'^(UPI|NEFT|IMPS|RTGS|POS|ATM|NACH|EMI)[/\-\s]*', '', text, flags=re.IGNORECASE)
    
    text = re.sub(r'@\w+', '', text)  # VPA handles
    text = re.sub(r'\d{4,}', '', text)  # Long digit strings
    text = re.sub(r'\*+', '', text)  # Card fragments
    text = re.sub(r'\b(PVT|LTD|LIMITED|PVT LTD)\b', '', text, flags=re.IGNORECASE)
    
    cities = ['bangalore', 'mumbai', 'delhi', 'chennai', 'kolkata', 'hyderabad', 'pune', 'ahmedabad']
    for city in cities:
        text = re.sub(rf'\b{city}\b', '', text, flags=re.IGNORECASE)
    
    text = text.strip()
    return text.title() if text else "Unknown"

def normalize_merchants(df: pd.DataFrame, fuzzy_threshold: int = 85) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Normalize merchant names using dictionary and fuzzy matching."""
    merchant_dict = load_merchant_dict()
    
    alias_to_canonical = {}
    for canonical, aliases in merchant_dict.items():
        for alias in aliases:
            alias_to_canonical[alias.lower()] = canonical
    
    def find_merchant(description: str) -> Tuple[str, str]:
        if pd.isna(description):
            return "Unknown", "unmatched"
        
        cleaned = extract_merchant_from_text(description)
        cleaned_lower = cleaned.lower()
        
        # Check for personal transfers
        if any(pattern in cleaned_lower for pattern in ['upi', 'pay', 'send', 'transfer']):
            if re.search(r'\b[a-zA-Z]+\b', cleaned_lower):
                return "Personal transfer", "personal"
        
        # Exact match
        if cleaned_lower in alias_to_canonical:
            return alias_to_canonical[cleaned_lower], "exact"
        
        # Fuzzy match
        best_match = process.extractOne(
            cleaned_lower,
            list(alias_to_canonical.keys()),
            scorer=fuzz.partial_ratio
        )
        
        if best_match and best_match[1] >= fuzzy_threshold:
            return alias_to_canonical[best_match[0]], "fuzzy"
        
        return cleaned if cleaned else "Unknown", "unmatched"
    
    if 'description' in df.columns:
        results = df['description'].apply(find_merchant)
        df['merchant'] = results.apply(lambda x: x[0])
        df['merchant_match_confidence'] = results.apply(lambda x: x[1])
    else:
        df['merchant'] = "Unknown"
        df['merchant_match_confidence'] = "unmatched"
    
    matched_count = (df['merchant_match_confidence'] != 'unmatched').sum()
    total_count = len(df)
    coverage = (matched_count / total_count * 100) if total_count > 0 else 0
    
    return df, {
        "merchant_coverage_percent": round(coverage, 2),
        "matched_merchants": int(matched_count),
        "unmatched_merchants": int(total_count - matched_count),
        "errors": []
    }