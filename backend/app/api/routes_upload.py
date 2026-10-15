from typing import Any

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.api.deps import get_current_user_id
from app.core.supabase_client import get_supabase_service_client
from app.preprocessing.pipeline import run_pipeline
from app.schemas.api import UploadResponse

router = APIRouter(tags=["Upload"])

TRANSACTION_INSERT_BATCH = 500

PRIVACY_SAFE_TRANSACTION_FIELDS = (
    "txn_date",
    "merchant",
    "category",
    "amount",
    "direction",
    "transaction_type",
    "possible_recurring",
    "possible_unusual",
    "dedupe_hash",
)


def _csv_extension_ok(filename: str | None) -> bool:
    if not filename:
        return False
    return filename.lower().endswith(".csv")


def _json_value(value: Any) -> Any:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return None
    if isinstance(value, (pd.Timestamp,)):
        return value.strftime("%Y-%m-%d")
    if hasattr(value, "item"):
        try:
            return value.item()
        except (ValueError, AttributeError):
            pass
    if isinstance(value, bool):
        return bool(value)
    if isinstance(value, (int, float)):
        return round(float(value), 2) if isinstance(value, float) else int(value)
    return str(value)


def _build_transaction_rows(
    dataframe: pd.DataFrame,
    *,
    user_id: str,
    upload_id: str,
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []

    for _, record in dataframe.iterrows():
        row: dict[str, Any] = {
            "user_id": user_id,
            "upload_id": upload_id,
        }

        for field in PRIVACY_SAFE_TRANSACTION_FIELDS:
            if field not in dataframe.columns:
                continue
            parsed = _json_value(record.get(field))
            if parsed is not None:
                row[field] = parsed

        if "txn_date" not in row or "amount" not in row or "direction" not in row:
            continue

        rows.append(row)

    return rows


def _insert_transactions_in_batches(
    supabase,
    rows: list[dict[str, Any]],
) -> None:
    for start in range(0, len(rows), TRANSACTION_INSERT_BATCH):
        chunk = rows[start : start + TRANSACTION_INSERT_BATCH]
        response = supabase.table("transactions").insert(chunk).execute()
        if not response.data and chunk:
            raise RuntimeError("Could not save transaction rows.")


def _delete_upload_for_user(supabase, upload_id: str, user_id: str) -> None:
    supabase.table("uploads").delete().eq("id", upload_id).eq(
        "user_id",
        user_id,
    ).execute()


@router.post("/upload", response_model=UploadResponse)
async def upload_statement_csv(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user_id),
):
    if not _csv_extension_ok(file.filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Upload a CSV file with a .csv extension.",
        )

    file_bytes = await file.read()

    try:
        pipeline_result = run_pipeline(file_bytes)
    except RuntimeError as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The statement could not be processed. Check the CSV format and try again.",
        ) from error

    if not pipeline_result.get("valid"):
        errors = pipeline_result.get("errors") or []
        message = (
            "; ".join(str(item) for item in errors)
            if errors
            else "The CSV could not be processed."
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message,
        )

    summary = pipeline_result.get("summary") or {}

    if summary.get("status") != "ok":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=summary.get("message", "No valid transactions were found in the file."),
        )

    analysis_period = summary.get("analysis_period") or {}
    data_quality = summary.get("data_quality") or {}

    period_start = analysis_period.get("from")
    period_end = analysis_period.get("to")
    months_available = int(analysis_period.get("months_available") or 1)

    rows_found = int(data_quality.get("rows_found") or 0)
    rows_accepted = int(data_quality.get("rows_accepted") or 0)
    rows_rejected = int(data_quality.get("rows_rejected") or 0)

    dataframe: pd.DataFrame = pipeline_result.get("dataframe")
    if dataframe is None or dataframe.empty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid transactions were found in the file.",
        )

    supabase = get_supabase_service_client()
    safe_filename = (file.filename or "statement.csv").split("\\")[-1].split("/")[-1]

    upload_response = (
        supabase.table("uploads")
        .insert(
            {
                "user_id": user_id,
                "filename": safe_filename[:255],
                "date_from": period_start,
                "date_to": period_end,
                "rows_found": rows_found,
                "rows_accepted": rows_accepted,
                "rows_rejected": rows_rejected,
            }
        )
        .execute()
    )

    upload_rows = upload_response.data or []
    if not upload_rows:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Upload metadata could not be saved.",
        )

    upload_id = str(upload_rows[0]["id"])

    try:
        transaction_rows = _build_transaction_rows(
            dataframe,
            user_id=user_id,
            upload_id=upload_id,
        )

        if transaction_rows:
            _insert_transactions_in_batches(supabase, transaction_rows)

        summary_response = (
            supabase.table("processed_statement_summaries")
            .insert(
                {
                    "user_id": user_id,
                    "upload_id": upload_id,
                    "period_start": period_start,
                    "period_end": period_end,
                    "months_available": months_available,
                    "summary": summary,
                    "data_quality": data_quality,
                }
            )
            .execute()
        )

        summary_rows = summary_response.data or []
        if not summary_rows:
            raise RuntimeError("Summary could not be saved.")

    except Exception as error:
        _delete_upload_for_user(supabase, upload_id, user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Upload processing finished but saving results failed. Please try again.",
        ) from error

    return UploadResponse(
        upload_id=upload_id,
        summary_id=str(summary_rows[0]["id"]),
        rows_found=rows_found,
        rows_accepted=rows_accepted,
        rows_rejected=rows_rejected,
        period_start=period_start,
        period_end=period_end,
        months_available=months_available,
        processing_status="completed",
    )
