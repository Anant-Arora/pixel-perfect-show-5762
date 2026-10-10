import json
from pathlib import Path
from typing import Any

import pandas as pd


def load_category_rules() -> dict[str, Any]:
    config_path = (
        Path(__file__).resolve().parent.parent
        / "config"
        / "category_rules.json"
    )

    with open(config_path, "r", encoding="utf-8") as file:
        return json.load(file)


def categorize_transactions(
    dataframe: pd.DataFrame
) -> tuple[pd.DataFrame, dict[str, Any]]:
    rules = load_category_rules()

    merchant_map = rules.get("merchant_to_category", {})
    keyword_map = rules.get("keyword_to_category", {})

    def assign_category(row: pd.Series) -> str:
        merchant = str(row.get("merchant", "")).lower()
        description = str(row.get("description", "")).lower()
        direction = str(row.get("direction", "")).lower()

        for merchant_key, category in merchant_map.items():
            if merchant_key in merchant:
                return category

        for keyword, category in keyword_map.items():
            if keyword in description:
                return category

        if direction == "credit":
            if "refund" in description:
                return "Refund"
            return "Income"

        return "Other"

    dataframe["category"] = dataframe.apply(
        assign_category,
        axis=1
    )

    uncertain_mask = dataframe["category"] == "Other"
    dataframe["category_uncertain"] = uncertain_mask

    return dataframe, {
        "categories_assigned": len(dataframe),
        "uncertain_categories": int(uncertain_mask.sum()),
        "errors": []
    }