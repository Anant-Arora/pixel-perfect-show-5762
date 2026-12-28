"""Fast release regression, independent of the optional full training run."""

from app.forecast.synthetic import generate
from app.forecast.registry import load
from app.forecast.service import estimate


def verify():
    releases = load()
    series = generate(91, "salary").at(360)
    for h, expected in [(7, [0, 753604, -603436]), (30, [7362250, 4223640, 2295049])]:
        actual = estimate(series, h, releases[str(h)], 0)
        if [b.median for b in actual.values()] != expected:
            raise RuntimeError("Forecast regression")
    print("P06 release replay passed for both horizons")


if __name__ == "__main__":
    verify()
