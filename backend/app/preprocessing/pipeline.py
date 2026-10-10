from typing import Any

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
from app.preprocessing.gemini_input_builder import build_gemini_input
from app.preprocessing.summary import create_summary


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

    # Stage 1: Load and validate CSV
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

    # Stage 2: Run preprocessing stages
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

        if dataframe.empty:
            return {
                "valid": False,
                "dataframe": dataframe,
                "reports": reports,
                "trace": trace,
                "errors": stage_report.get("errors", [])
            }

        # Stage 3: Build compact financial summary
    try:
        feature_report = reports.get("feature_builder", {})

        summary = create_summary(
            dataframe,
            quality_report=reports,
            recurring_candidates=feature_report.get(
                "recurring_candidates",
                []
            ),
            price_change_candidates=feature_report.get(
                "price_change_candidates",
                []
            )
        )
    except Exception as error:
        raise RuntimeError(
            f"Stage 'summary' failed: {error}"
        ) from error

    reports["summary"] = {
        "status": summary.get("status"),
        "errors": []
    }

    trace.append({
        "stage": "summary",
        "rows": len(dataframe),
        "columns": list(summary.keys())
    })

    # Stage 4: Prepare compact privacy-safe Gemini payload
    try:
        gemini_payload, gemini_report = build_gemini_input(summary)
    except Exception as error:
        raise RuntimeError(
            f"Stage 'gemini_input_builder' failed: {error}"
        ) from error

    reports["gemini_input_builder"] = gemini_report

    trace.append({
        "stage": "gemini_input_builder",
        "rows": 1,
        "columns": list(gemini_payload.keys())
    })

    return {
        "valid": True,
        "dataframe": dataframe,
        "summary": summary,
        "gemini_payload": gemini_payload,
        "reports": reports,
        "trace": trace
    }