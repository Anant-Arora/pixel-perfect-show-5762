"""Local synthetic P06 measurements. Timings include no provider or network calls."""

from time import perf_counter
from calendar import monthrange
import json
import numpy as np
from app.forecast.evaluation import population, reliability, score
from app.forecast.paths import blocks, totals, TARGETS
from app.forecast.features import features
from app.forecast.dataset import panel
from app.forecast.registry import load
from app.forecast.service import estimate, predict
from tests.test_forecast import fixture, A


def elapsed(fn, n=10):
    start = perf_counter()
    for _ in range(n):
        fn()
    return (perf_counter() - start) * 1000 / n


def measure(h):
    release = load()[str(h)]
    rows = population(20000, 470, 571, 32, h, 6)
    estimates = []
    month = []
    start = perf_counter()
    for row in rows:
        hist = row["history"]
        estimates.append(estimate(hist, h, release, 0))
    replay_ms = (perf_counter() - start) * 1000
    for row in population(30000, 481, 543, 30, h, 6):
        hist = row["history"]
        last = hist.start.fromordinal(hist.start.toordinal() + len(hist.flows) - 1)
        remaining = monthrange(last.year, last.month)[1] - last.day
        if 0 < remaining <= h:
            z = hist.targets()[:, 1]
            # Fixed synthetic budget policy set using the previous full 30 days.
            cap = z[-last.day - 30 : -last.day].sum() - z[-last.day :].sum()
            v = totals(blocks(hist, h))[:, :remaining, 1].sum(1)
            month.append([(v > cap).mean(), row["actual"][:remaining, 1:].sum() > cap])
    result = dict(
        replay_ms=replay_ms,
        calendar_budget=reliability(*np.array(month).T),
    )
    for j, t in enumerate(TARGETS):
        q = np.array(
            [
                [b[t].floor, b[t].low, b[t].median, b[t].high, b[t].ceiling]
                for b in estimates
            ]
        )
        result[t] = score(
            np.array([row["y"][j] for row in rows]),
            q,
            np.array([row["scale"][j] for row in rows]),
        )
        if not (
            0.75 <= result[t]["coverage80"] <= 0.85
            and result[t]["pinball"] < release[t]["reference"]
        ):
            raise RuntimeError("Serving regression")
    s = fixture()
    data = panel(s, h, True)[0]
    result["feature_ms"] = elapsed(lambda: features(data))
    result["estimate_ms"] = elapsed(lambda: estimate(data, h, release, 0))
    result["request_ms"] = elapsed(lambda: predict(s, A, h, None, True))
    sparse = fixture(hole=True)
    result["missing_ms"] = elapsed(lambda: predict(sparse, A, h, None, True))
    dense = fixture()
    dense.evidence *= 50
    result["dense_panel_ms"] = elapsed(lambda: panel(dense, h, True), 3)

    def refresh():
        s.revision += 1
        assert predict(s, A, h, None, True).revision == s.revision

    result["refresh_ms"] = elapsed(refresh)
    accounts = [fixture() for _ in range(4)]
    for i, item in enumerate(accounts):
        aid = str(i)
        item.positions[0].entity = aid
        item.ledger_revisions = {aid: 1}
        for row in item.evidence:
            row["account_id"] = aid
    result["four_ms"] = elapsed(
        lambda: [predict(x, str(i), h, None, False) for i, x in enumerate(accounts)], 3
    )
    return result


if __name__ == "__main__":
    print(json.dumps({h: measure(h) for h in (7, 30)}, allow_nan=False))
