from pathlib import Path

from app.preprocessing.pipeline import run_pipeline


def test_messy_csv():
    # test_pipeline.py is in backend/app/preprocessing/
    # parents[0] = preprocessing
    # parents[1] = app
    # parents[2] = backend
    csv_path = Path(__file__).resolve().parents[2] / "tests" / "sample_data" / "messy_test.csv"

    if not csv_path.is_file():
        raise FileNotFoundError(f"Test CSV not found: {csv_path}")

    result = run_pipeline(csv_path.read_bytes())

    print("CSV:", csv_path)
    print("Valid:", result["valid"])
    print("Rows:", len(result["dataframe"]))
    print("Trace:", result["trace"])

    if not result["valid"]:
        print("Errors:", result.get("errors"))
        print("Reports:", result["reports"])

    assert result["valid"] is True


if __name__ == "__main__":
    test_messy_csv()