from datetime import timedelta
import numpy as np
import pytest
from fastapi.testclient import TestClient
from main import app
from app.forecast import registry
from app.forecast.features import features, vector
from app.forecast.synthetic import generate, PROFILES
from app.forecast.paths import blocks, totals, events
from app.forecast.monitor import Monitor, Limits
from app.forecast.evaluation import sample, score, reliability
from app.forecast.service import predict, estimate
from app.twin.engine import replay
from .test_twin import source, post, event, A, D, START


def fixture(opening=2000000, hole=False, scheduled=False):
    raw = source(opening)
    start = D(START)
    end = start + timedelta(days=179)
    raw["known"] = "2025-02-01T00:00:00+00:00"
    raw["imports"][0]["ends"] = str(end - timedelta(days=int(hole)))
    rows = raw["postings"]
    for i in range(180):
        d = start + timedelta(days=i)
        rows.append(post(-20000 - i, "expense", day=str(d)))
        if d.day == 3:
            rows.append(post(3500000, "income", day=str(d)))
        if scheduled and i % 7 == 0:
            rows.append(post(-30000, "expense", day=str(d)))
    if scheduled:
        raw["events"] = [
            event(1, "commitment", "essential", 30000, due=START, cadence="weekly")
        ]
    return replay(raw, A, "INR", start, end)


@pytest.mark.parametrize("h", [7, 30])
def test_reconcile(h):
    s = fixture()
    r = predict(s, A, h, 500000, True)
    assert r.samples == 181 - h and r.days == 180
    assert r.expected["spend"] == pytest.approx(sum(r.categories.values()))
    assert r.expected["income"] - r.expected["spend"] == pytest.approx(
        r.expected["net"]
    )
    assert r.bands["balance"].median == s.history[-1].closing + r.bands["net"].median
    assert r.trajectory[-1].mean_close == round(r.expected["balance"])
    for b in r.bands.values():
        assert b.floor <= b.low <= b.median <= b.high <= b.ceiling
        assert b.raw + b.adjustment == pytest.approx(b.median)
        assert 0.75 <= b.coverage <= 0.85
    assert all(0 <= p <= 1 for p in r.risks.values())
    assert "Unknown" not in r.model_dump_json()


def test_commitments():
    s = fixture(scheduled=True)
    r = predict(s, A, 7, None, True)
    assert r.confirmed == 30000
    assert r.expected["spend"] == pytest.approx(
        predict(fixture(), A, 7, None, True).expected["spend"] + 30000
    )
    assert not predict(s, A, 7, None, False).bands


def test_gaps():
    assert not predict(fixture(hole=True), A, 7, None, True).bands
    r = predict(fixture(None), A, 30, None, True)
    assert "balance" not in r.bands and "negative" not in r.risks
    assert "budget" not in r.risks


@pytest.mark.parametrize("profile", PROFILES)
def test_replay(profile):
    s = generate(3, profile)
    assert np.array_equal(s.flows, generate(3, profile).flows)
    row = sample(s, 330, 7)
    if profile == "sparse":
        assert row is None
        return
    s.flows[330:] += 400
    assert np.array_equal(row["x"], sample(s, 330, 7)["x"])
    assert np.allclose(row["x"], vector(s.at(330)))
    assert features(s.at(330))["spend_7_mean"] == s.targets()[323:330, 1].mean()
    assert sample(s, 60, 30) is None
    assert np.array_equal(row["seasonal"], s.targets()[323:330].sum(0))


def test_missing_and_temporal():
    s = generate(7, "salary")
    s.observed[200] = False
    assert len(s.at(210).flows) == 9
    assert "spend_14_mean" not in features(s.at(210))
    with pytest.raises(ValueError):
        blocks(s, 7)


def test_path_order():
    paths = np.array([[[0, 8], [10, 0]], [[10, 0], [0, 8]]])
    assert events(paths, 0, 10, 2, 10, 2)["before_income"].tolist() == [True, False]
    assert (totals(paths).sum(1)[:, 2] == 2).all()


def test_gates(monkeypatch):
    monkeypatch.setattr(registry, "DIGEST", "bad")
    assert predict(fixture(), A, 30, None, True).status == "unreliable"


def test_incompatible(monkeypatch):
    monkeypatch.setattr(registry, "SCHEMA", "bad")
    with pytest.raises(ValueError):
        registry.load()


def test_monitor():
    m = Monitor(Limits(minimum=1))
    m.observe(1000, 0.6, 4, True, True)
    m.outcome(10**12, predict(fixture(), A, 7, None, True).bands["spend"])
    assert set(m.alerts()) == {
        "missing",
        "shift",
        "slow",
        "coverage",
        "failure",
        "fallback",
    }


def test_metrics():
    r = score(np.array([2]), np.array([[0, 1, 2, 3, 4]]), np.array([0]))
    assert r["mae"] == 0 and r["mase"] is None and r["coverage80"] == 1
    assert reliability(np.array([0.0, 1.0]), np.array([0, 1]))["brier"] == 0


@pytest.mark.parametrize("suffix", ["", "/history"])
def test_auth(suffix):
    assert (
        TestClient(app)
        .post(f"/v1/accounts/{A}/forecast" + suffix, json=dict(end=START, horizon=7))
        .status_code
        == 401
    )


def test_serve_replay():
    s = generate(171, "salary").at(180)
    for h in (7, 30):
        records = registry.load()[str(h)]
        b = estimate(s, h, records, 0)
        assert b["spend"].seasonal == int(np.resize(s.targets()[-7:], (h, 3)).sum(0)[1])
        assert b["net"].method == ("joint" if h == 7 else "ridge")


def test_linear_attribution_and_currency_boundaries():
    s = fixture()
    r = predict(s, A, 30, None, True)
    for k in ("net", "income", "balance", "liquidity"):
        b = r.bands[k]
        assert sum(b.contributions.values()) == pytest.approx(b.raw)
    s.currency = "USD"
    assert not predict(s, A, 7, None, True).samples


def test_synthetic_shift_and_no_false_high_confidence():
    s = fixture()
    for row in s.evidence:
        if row["direction"] == "debit" and D(row["txn_date"]) > s.ends - timedelta(
            days=30
        ):
            row["minor"] *= 5
    assert predict(s, A, 7, None, True).status == "unreliable"


def test_history_cutoff_for_local_close(monkeypatch):
    from app.api import forecast
    from types import SimpleNamespace

    calls = []
    monkeypatch.setattr(forecast, "account", lambda *args: dict(zone="Asia/Kolkata"))
    monkeypatch.setattr(forecast, "require", lambda *args: None)

    def read(owner, a, end, cutoff=None):
        calls.append((end, cutoff))
        return fixture(), True

    monkeypatch.setattr(forecast, "read", read)
    result = forecast.run(
        SimpleNamespace(db=None), A, forecast.Request(end="2024-07-29", horizon=7), True
    )
    assert calls[0][1].isoformat() == "2024-07-29T23:59:59.999999+05:30"
    assert (
        calls[1][1] is None
        and result.accuracy["spend"]
        == result.observed_spend - result.bands["spend"].median
    )
