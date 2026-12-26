import json
from pathlib import Path

from app.preprocessing.pipeline import run_pipeline


def test_messy_csv():
    fixture = Path(__file__).resolve().parents[2] / "tests/sample_data/messy_test.csv"
    result = run_pipeline(fixture.read_bytes())
    assert result["valid"] is True
    assert len(result["dataframe"]) == 32
    payload = result["gemini_payload"]
    assert set(payload) == {
        "schema_version", "analysis_period", "overview", "categories",
        "top_merchants", "monthly_totals", "repeat_purchase_checks",
        "recurring_candidates", "price_change_candidates", "unusual_amounts",
        "data_quality",
    }
    assert payload["schema_version"] == "1.0"
    assert payload["overview"]["transaction_count"] == 32
    assert result["reports"]["gemini_input_builder"]["privacy_check_passed"]
    encoded = json.dumps(payload).lower()
    for marker in ("upi/", "400100100101", "swiggy@ybl", "xxxxxx1234", "source_reference"):
        assert marker not in encoded
