import hashlib
from typing import Any

import pandas as pd


def generate_dedupe_hash(row: pd.Series) -> str:
    txn_date = "" if pd.isna(row.get("txn_date")) else str(row.get("txn_date"))
    amount = 0 if pd.isna(row.get("amount")) else float(row.get("amount"))
    direction = "" if pd.isna(row.get("direction")) else str(row.get("direction"))
    merchant = "" if pd.isna(row.get("merchant")) else str(row.get("merchant"))
    reference = "" if pd.isna(row.get("source_reference")) else str(row.get("source_reference"))

    hash_input = (
        f"{txn_date}|{amount:.2f}|{direction}|{merchant}|{reference}"
    )

    return hashlib.md5(hash_input.encode("utf-8")).hexdigest()


def deduplicate_transactions(
    dataframe: pd.DataFrame,
    flag_possible_duplicates: bool = True
) -> tuple[pd.DataFrame, dict[str, Any]]:
    dataframe["dedupe_hash"] = dataframe.apply(
        generate_dedupe_hash,
        axis=1
    )

    original_count = len(dataframe)

    dataframe = dataframe.drop_duplicates(
        subset=["dedupe_hash"],
        keep="first"
    ).copy()

    exact_duplicates_removed = original_count - len(dataframe)

    possible_duplicates = 0

    if flag_possible_duplicates:
        duplicate_group_sizes = dataframe.groupby(
            ["txn_date", "amount", "merchant", "direction"]
        )["txn_date"].transform("size")

        dataframe["possible_duplicate"] = duplicate_group_sizes > 1
        possible_duplicates = int(dataframe["possible_duplicate"].sum())

    return dataframe, {
        "exact_duplicates_removed": int(exact_duplicates_removed),
        "possible_duplicates_flagged": possible_duplicates,
        "final_transaction_count": len(dataframe),
        "errors": []
    }
