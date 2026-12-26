import csv
from io import StringIO
from typing import Any

import pandas as pd


def load_and_validate_csv(
    file_bytes: bytes,
    max_size_mb: int = 5,
    max_rows: int = 10_000
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Load a bank-statement CSV with a three-line preamble."""

    if len(file_bytes) > max_size_mb * 1024 * 1024:
        return pd.DataFrame(), {
            "valid": False,
            "errors": [f"File is larger than {max_size_mb} MB."]
        }

    if not file_bytes.strip():
        return pd.DataFrame(), {
            "valid": False,
            "errors": ["The uploaded file is empty."]
        }

    try:
        text = file_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        return pd.DataFrame(), {
            "valid": False,
            "errors": ["Unable to decode the CSV file. Save it as UTF-8 CSV."]
        }

    lines = text.splitlines()

    if len(lines) < 4:
        return pd.DataFrame(), {
            "valid": False,
            "errors": ["The CSV does not contain enough rows to include a transaction header."]
        }

    # Skip:
    # line 0: DEMO BANK STATEMENT
    # line 1: Account No
    # line 2: Period
    # line 3: real CSV header
    try:
        dataframe = pd.read_csv(
            StringIO(text),
            skiprows=3,
            header=0,
            engine="python",
            skip_blank_lines=True,
            on_bad_lines="error"
        )
    except (csv.Error, pd.errors.ParserError, pd.errors.EmptyDataError):
        return pd.DataFrame(), {
            "valid": False,
            "errors": ["Invalid CSV structure. Check the header and quoted fields."]
        }

    if dataframe.empty:
        return pd.DataFrame(), {
            "valid": False,
            "errors": ["No transaction rows were found below the header."]
        }

    original_rows = len(dataframe)

    if original_rows > max_rows:
        return pd.DataFrame(), {"valid": False, "errors": [f"Row limit {max_rows} exceeded."]}

    return dataframe, {
        "valid": True,
        "encoding": "utf-8-sig",
        "delimiter": ",",
        "header_line_number": 4,
        "original_rows": original_rows,
        "rows_processed": len(dataframe),
        "errors": [],
        "warnings": []
    }