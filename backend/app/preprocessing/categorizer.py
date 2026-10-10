import pandas as pd
import json
from pathlib import Path
from typing import Tuple, Dict, Any

def load_category_rules() -> Dict[str, Any]:
    """Load category rules configuration."""
    config_path = Path(__file__).parent.parent / "config" / "category_rules.json"
    with open(config_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def categorize_transactions(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Assign categories to transactions."""
    rules = load_category_rules()
    merchant_map = rules.get('merchant_to_category', {})
    keyword_map = rules.get('keyword_to_category', {})
    
    def assign_category(row) -> str:
        merchant = row.get('merchant', '').lower()
        description = row.get('description', '').lower()
        direction = row.get('direction', 'debit')
        
        for merchant_key, category in merchant_map.items():
            if merchant_key in merchant:
                return category
        
        for keyword, category in keyword_map.items():
            if keyword in description:
                return category
        
        if direction == 'credit':
            if 'refund' in description:
                return 'Refund'
            return 'Income'
        
        return 'Other'
    
    df['category'] = df.apply(assign_category, axis=1)
    
    uncertain_mask = df['category'] == 'Other'
    df.loc[uncertain_mask, 'category_uncertain'] = True
    
    return df, {
        "categories_assigned": len(df),
        "uncertain_categories": int(uncertain_mask.sum()),
        "errors": []
    }