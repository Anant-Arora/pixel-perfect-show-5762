import pandas as pd
import hashlib
from typing import Tuple, Dict, Any

def generate_dedupe_hash(row) -> str:
    """Generate stable dedupe hash."""
    hash_input = f"{row.get('txn_date', '')}{row.get('amount', 0)}{row.get('direction', '')}{row.get('merchant', '')}{row.get('source_reference', '')}"
    return hashlib.md5(hash_input.encode()).hexdigest()

def deduplicate_transactions(df: pd.DataFrame, flag_possible_duplicates: bool = True) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Remove exact duplicates and flag possible duplicates."""
    df['dedupe_hash'] = df.apply(generate_dedupe_hash, axis=1)
    
    original_count = len(df)
    df_no_duplicates = df.drop_duplicates(subset=['dedupe_hash'], keep='first')
    exact_duplicates_removed = original_count - len(df_no_duplicates)
    
    possible_duplicates = 0
    if flag_possible_duplicates:
        grouped = df_no_duplicates.groupby(['txn_date', 'amount', 'merchant', 'direction'])
        possible_duplicate_mask = grouped.transform('size') > 1
        
        if 'source_reference' in df_no_duplicates.columns:
            df_final = df_no_duplicates.drop_duplicates(subset=['txn_date', 'amount', 'merchant', 'direction'], keep='first')
            possible_duplicates = len(df_no_duplicates) - len(df_final)
            df_final['possible_duplicate'] = False
        else:
            df_final = df_no_duplicates.copy()
            df_final['possible_duplicate'] = possible_duplicate_mask
            possible_duplicates = possible_duplicate_mask.sum()
    
    return df_final, {
        "exact_duplicates_removed": int(exact_duplicates_removed),
        "possible_duplicates_flagged": int(possible_duplicates),
        "final_transaction_count": len(df_final),
        "errors": []
    }