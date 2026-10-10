from pathlib import Path

from app.preprocessing.pipeline import run_pipeline


def test_messy_csv():
    csv_path = (
        Path(__file__).resolve().parents[2]
        / "tests"
        / "sample_data"
        / "messy_test.csv"
    )

    if not csv_path.is_file():
        raise FileNotFoundError(f"Test CSV not found: {csv_path}")

    result = run_pipeline(csv_path.read_bytes())

    print("CSV:", csv_path)
    print("Valid:", result["valid"])
    print("Clean rows:", len(result["dataframe"]))
    print("Gemini records:", len(result["gemini_transactions"]))

    print("\nProcessing trace:")
    for item in result["trace"]:
        print(item)

    print("\nFirst Gemini record:")
    if result["gemini_transactions"]:
        print(result["gemini_transactions"][0])

    assert result["valid"] is True
    assert len(result["gemini_transactions"]) > 0


if __name__ == "__main__":
    test_messy_csv()