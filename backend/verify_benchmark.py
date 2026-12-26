"""Compare the complete experiment output, including score contributions."""
import json
from pathlib import Path
import subprocess
import sys


def main():
    root = Path(__file__).resolve().parent
    expected = json.loads((root / "benchmark.json").read_text(encoding="utf-8"))
    actual = json.loads(subprocess.check_output([sys.executable, str(root / "experiment.py")]))
    if [r["seed"] for r in actual] != [7, 42, 91] or actual != expected:
        raise SystemExit(f"Benchmark mismatch. Reproduced {actual!r}")
    print("Matched benchmark.json for seeds 7, 42, 91")


if __name__ == "__main__":
    main()
