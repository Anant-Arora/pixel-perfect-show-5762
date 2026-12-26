"""P02 response adapter. All new writes use the P03 transaction boundary."""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from app.api.deps import Identity, authenticate
from app.api.privacy import require
from app.core.security import FILE_LIMIT
from app.schemas.api import UploadResponse
from app.ledger.ingest import columns, SCALES
from app.ledger.service import write, stage, confirm

router = APIRouter(tags=["Upload"])


def run_pipeline(blob):
    # Reject malformed headers before creating a compatibility account.
    import csv
    from io import StringIO

    try:
        lines = StringIO(blob.decode("utf-8-sig"))
        for _ in range(16):
            line = lines.readline(8192)
            if not line:
                break
            for delim in (",", ";", "\t"):
                if columns(
                    [s.strip() for s in next(csv.reader([line], delimiter=delim))], {}
                ):
                    return {"valid": True}
    except (UnicodeError, csv.Error, ValueError):
        pass
    return {"valid": False}


def bounded(file):
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(400, "CSV required.")
    blob = file.file.read(FILE_LIMIT + 1)
    if len(blob) > FILE_LIMIT:
        raise HTTPException(413, "File exceeds 5 MiB.")
    return blob


@router.post("/upload", response_model=UploadResponse)
def upload_statement_csv(
    file: UploadFile = File(...), identity: Identity = Depends(authenticate)
):
    require(identity.db, "financial")
    blob = bounded(file)
    if not run_pipeline(blob)["valid"]:
        raise HTTPException(400, "Invalid CSV.")
    profiles = (
        identity.db.table("profiles")
        .select("currency")
        .eq("id", identity.id)
        .limit(1)
        .execute()
        .data
    )
    currency = (profiles[0].get("currency") if profiles else None) or "INR"
    if currency not in SCALES:
        raise HTTPException(422, "Unsupported account currency.")
    a = write(
        identity,
        "default",
        dict(
            label="Statement " + currency,
            currency=currency,
            zone="Asia/Kolkata",
            scale=SCALES[currency],
        ),
    )
    preview = stage(identity, a, blob, {})
    if preview["receipt"]:
        return preview["receipt"]
    if any(r["status"] == "review" for r in preview["rows"]):
        raise HTTPException(409, "Review overlapping rows through v1 imports.")
    return confirm(identity, a["id"], preview["id"], preview["revision"], [])
