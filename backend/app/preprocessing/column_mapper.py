import pandas as pd
import json
from pathlib import Path
from typing import Dict, List, Tuple, Any

def load_column_aliases() -> Dict[str, List[str]]:
    """Load column alias configuration."""
    config_path = Path(__file__).parent.parent / "config" / "column_aliases.json"
    with open(config_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def normalize_column_name(name: str) -> str:
    """Normalize column name for comparison."""
    return ' '.join(str(name).lower().split())

def map_columns(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Map messy column names to standard schema."""
    aliases = load_column_aliases()
    column_mapping = {}
    unmapped_required = []
    
    normalized_columns = {normalize_column_name(col): col for col in df.columns}
    
    for target, alias_list in aliases.items():
        for alias in alias_list:
            normalized_alias = normalize_column_name(alias)
            if normalized_alias in normalized_columns:
                column_mapping[normalized_columns[normalized_alias]] = target
                break
    
    required = ['date', 'description']
    has_amount = 'amount' in column_mapping.values()
    has_debit_credit = 'debit' in column_mapping.values() and 'credit' in column_mapping.values()
    
    mapped_df = df.rename(columns=column_mapping)
    
    available = set(mapped_df.columns)
    for req in required:
        if req not in available:
            unmapped_required.append(req)
    
    if not has_amount and not has_debit_credit:
        unmapped_required.append('amount or debit/credit')
    
    errors = []
    if unmapped_required:
        errors.append(f"Missing required columns: {', '.join(unmapped_required)}")
    
    return mapped_df, {
        "column_mapping": column_mapping,
        "required_columns": required,
        "has_amount": has_amount,
        "has_debit_credit": has_debit_credit,
        "errors": errors
    }