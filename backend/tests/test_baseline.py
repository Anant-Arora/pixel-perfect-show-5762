import asyncio
import math
from pathlib import Path
from unittest.mock import patch

import pandas as pd
import pytest
import httpx

from app.ai.analysis_service import create_spending_analysis
from app.ai.chat_service import create_chat_answer
from app.ai.safety import validate_ai_payload
from app.preprocessing.amount_cleaner import parse_amount
from app.preprocessing.explanations import audit_debits
from app.preprocessing.gemini_input_builder import build_gemini_input
from app.preprocessing.pipeline import run_pipeline
from app.preprocessing.privacy_sanitizer import validate_gemini_payload
from main import app


@pytest.fixture(scope="module")
def demo():
    return run_pipeline((Path(__file__).parent / "sample_data/messy_test.csv").read_bytes())


def test_offline_startup():
    async def check():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://local") as client:
            response = await client.get("/")
            assert response.json()["status"] == "running"

    asyncio.run(check())


@pytest.mark.parametrize("raw", [b"", b"bad,x\n1,2\n3,4\n5,6", b'date,description,amount\n"bad\na\nb'])
def test_invalid_csv(raw):
    result = run_pipeline(raw)
    assert result["valid"] is False
    assert not result.get("gemini_payload")


def test_normalization_and_merchant(demo):
    first = demo["dataframe"].iloc[0]
    assert first.txn_date == pd.Timestamp("2026-01-01")
    assert (first.merchant, first.direction, first.amount) == ("swiggy", "debit", 450)
    assert parse_amount("₹1,250.75") == (1250.75, "INR")
    assert math.isnan(parse_amount("missing")[0])


def test_distinct_references_survive(demo):
    rows = demo["dataframe"]
    pair = rows[rows.possible_duplicate]
    assert len(pair) == 2
    assert pair.source_reference.nunique() == 2
    assert demo["reports"]["deduplicator"]["exact_duplicates_removed"] == 1


def test_cashflow_in_paise(demo):
    totals = demo["gemini_payload"]["overview"]
    assert totals["total_spending"] * 100 == 10833875
    assert totals["total_income"] * 100 == 13500000
    assert totals["total_refunds"] * 100 == 79900
    assert totals["net_cash_flow"] * 100 == 13500000 + 79900 - 10833875


@pytest.mark.parametrize("validate", [validate_gemini_payload, validate_ai_payload])
@pytest.mark.parametrize("unsafe", [
    {" Narration ": "private"}, {"raw_description": "private"}, {"account_number": "demo"},
    {"source_reference": "demo"}, {"phone": "demo"}, {"pan": "demo"},
    {"label": "synthetic@example.invalid"}, {"label": "synthetic@ybl"}, {"label": "1234567890"},
])
def test_reject_sensitive_data(validate, unsafe):
    with pytest.raises(ValueError):
        validate({"nested": [unsafe]})


def test_unknown_merchant_is_not_forwarded():
    summary = {"status": "ok", "top_merchants": [{"merchant": "Private Memo"}, {"merchant": "uber"}]}
    payload, _ = build_gemini_input(summary)
    assert payload["top_merchants"] == [{"merchant": "Unknown"}, {"merchant": "uber"}]
    assert summary["top_merchants"][0]["merchant"] == "Private Memo"
    with patch("app.ai.analysis_service.generate_structured_response") as generate:
        create_spending_analysis(summary)
        assert "Private Memo" not in generate.call_args.kwargs["prompt"]
    with patch("app.ai.chat_service.generate_structured_response") as generate:
        create_chat_answer(summary, "Summarise expenses")
        assert "Private Memo" not in generate.call_args.kwargs["prompt"]


def test_chat_rejects_sensitive_history():
    with patch("app.ai.chat_service.generate_structured_response") as generate:
        create_chat_answer({}, "Summary", recent_messages=[{"content": "fixture@example.invalid"}])
        generate.assert_not_called()


def test_payload_size_limit(demo):
    with pytest.raises(ValueError, match="too large"):
        build_gemini_input(demo["summary"], max_characters=10)


def test_category_histories_are_separate():
    frame = pd.DataFrame(dict(amount=[100]*8+[999], direction="debit",
                              category=["A"]*8+["B"], txn_date=pd.date_range("2026-01-01", periods=9)))
    assert audit_debits(frame)["evaluated"] == 0
