from typing import Any, Dict

import pandas as pd

from app.preprocessing.loader import load_and_validate_csv
from app.preprocessing.column_mapper import map_columns
from app.preprocessing.date_cleaner import clean_dates
from app.preprocessing.amount_cleaner import clean_amounts
from app.preprocessing.text_cleaner import clean_text
from app.preprocessing.merchant_normalizer import normalize_merchants
from app.preprocessing.categorizer import categorize_transactions
from app.preprocessing.deduplicator import deduplicate_transactions
from app.preprocessing.feature_builder import build_features


PIPELINE_STAGES = [
    ("column_mapper", map_columns),
    ("date_cleaner", clean_dates),
    ("amount_cleaner", clean_amounts),
    ("text_cleaner", clean_text),
    ("merchant_normalizer", normalize_merchants),
    ("categorizer", categorize_transactions),
    ("deduplicator", deduplicate_transactions),
    ("feature_builder", build_features),
]


def run_pipeline(file_bytes: bytes) -> dict[str, Any]:
    """Run the complete CSV preprocessing pipeline."""
    trace = []
    reports: dict[str, Any] = {}

    # Stage 1: Load CSV
    try:
        dataframe, loader_report = load_and_validate_csv(file_bytes)
    except Exception as error:
        raise RuntimeError(f"Stage 'loader' failed: {error}") from error

    reports["loader"] = loader_report
    trace.append({
        "stage": "loader",
        "rows": len(dataframe),
        "columns": list(dataframe.columns)
    })

    if not loader_report.get("valid", False):
        return {
            "valid": False,
            "dataframe": pd.DataFrame(),
            "reports": reports,
            "trace": trace,
            "errors": loader_report.get("errors", [])
        }

    # Run preprocessing stages
    for stage_name, stage_function in PIPELINE_STAGES:
        try:
            dataframe, stage_report = stage_function(dataframe)
        except Exception as error:
            raise RuntimeError(
                f"Stage '{stage_name}' failed: {error}"
            ) from error

        reports[stage_name] = stage_report
        trace.append({
            "stage": stage_name,
            "rows": len(dataframe),
            "columns": list(dataframe.columns)
        })

        # Stop only if there are no usable rows left.
        if dataframe.empty:
            return {
                "valid": False,
                "dataframe": dataframe,
                "reports": reports,
                "trace": trace,
                "errors": stage_report.get("errors", [])
            }

    return {
        "valid": True,
        "dataframe": dataframe,
        "reports": reports,
        "trace": trace
    }