"""Synthetic accounting oracles, independent from the production equations."""

from datetime import date
from uuid import UUID
import pytest
from pydantic import ValidationError
from fastapi.testclient import TestClient
from main import app
from app.twin.engine import replay
from app.twin.model import Change

D = date.fromisoformat
A, B = [str(UUID(int=i)) for i in (1, 2)]
START = "2024-02-01"
END = "2024-02-29"
STAMP = "2024-03-01T12:00:00+00:00"


def source(opening=10000):
    return dict(
        known=STAMP,
        revision=9,
        events=[],
        accounts=[
            dict(
                id=A,
                label="Bank",
                revision=2,
                opening_day=START if opening is not None else None,
                opening_minor=opening,
            )
        ],
        imports=[
            dict(
                id="source",
                account_id=A,
                declared=True,
                receipt=dict(rows_rejected=0),
                starts=START,
                ends=END,
            )
        ],
        prefix=[],
        postings=[],
        edits=[],
    )


def post(amount, kind, tag="", aid=A, day=END):
    return dict(
        account_id=aid,
        txn_date=day,
        merchant="Unknown",
        direction="credit" if amount > 0 else "debit",
        minor=abs(amount),
        transaction_type=kind,
        category="Groceries",
        subcategory=tag,
    )


def event(n, kind, cls, value, day=START, entity=None, **kwargs):
    return dict(
        id=n,
        user_id=A,
        recorded=STAMP,
        effective=day,
        request_id=str(UUID(int=n + 100)),
        entity=entity or str(UUID(int=n + 10)),
        kind=kind,
        data=dict(currency="INR", label="Test", class_name=cls, minor=value, **kwargs),
    )


def calc(raw, start=START):
    return replay(raw, A, "INR", D(start), D(END))


def scope():
    return event(1, "scope", "register complete", None)


def test_transfer_conservation():
    raw = source()
    raw["accounts"].append(dict(raw["accounts"][0], id=B, opening_minor=8000))
    raw["events"] = [scope()]
    raw["postings"] = [post(-2000, "internal"), post(2000, "internal", aid=B)]
    out = calc(raw)
    assert out.history[-1].net_worth == 18000 and out.history[-1].cash_flow == 0
    assert [p.minor for p in out.positions] == [8000, 10000]
    assert calc(raw) == out


def test_missing_information():
    raw = source(None)
    raw["events"] = [scope()]
    assert calc(raw).history[-1].net_worth is None
    raw = source()
    assert calc(raw).history[-1].debt is None
    raw["events"] = [scope(), event(2, "asset", "mutual fund", None)]
    assert calc(raw).history[-1].assets is None
    assert calc(raw).indicators["Savings rate"].reason == "No positive denominator"


def test_dated_valuation_and_debt():
    raw = source()
    raw["events"] = [
        scope(),
        event(2, "asset", "investment", 500),
        event(3, "debt", "personal loan", 800),
        event(4, "asset", "investment", 700, END, str(UUID(int=12))),
        event(5, "debt", "personal loan", 600, END, str(UUID(int=13))),
    ]
    raw["postings"] = [
        post(-200, "expense", "Principal"),
        post(-50, "expense", "Interest"),
    ]
    s = calc(raw)
    assert s.history[0].net_worth == 9700
    assert (
        s.history[-1].net_worth == 9850
        and s.period["expenditure"] == 50
        and s.period["service"] == 250
    )
    assert s.changes["net_worth"] == 150


def test_loan_and_asset_purchase():
    raw = source()
    raw["postings"] = [
        post(100, "income", "Loan proceeds"),
        post(-70, "expense", "Asset purchase"),
    ]
    raw["events"] = [
        scope(),
        event(2, "debt", "personal loan", 100, END),
        event(3, "asset", "investment", 70, END),
    ]
    out = calc(raw)
    assert out.changes["net_worth"] == 0 and out.period["savings"] == 0
    assert out.period["external"] == 30


def test_refund_and_negative():
    raw = source(0)
    raw["postings"] = [post(-100, "expense"), post(20, "refund"), post(10, "reversal")]
    raw["events"] = [event(2, "reserve", "reserved funds", 25)]
    out = calc(raw)
    assert out.history[-1].closing == -70 and out.quality["minimum_liquidity"] == -95
    assert out.period["savings"] == -70


def test_schedule_month_end_and_shortfall():
    raw = source(500)
    raw["events"] = [
        event(
            1,
            "commitment",
            "essential",
            700,
            "2024-01-01",
            cadence="monthly",
            due="2024-01-31",
        )
    ]
    s = calc(raw)
    assert s.history[-1].scheduled == 700 and s.history[-1].closing == 500
    assert s.scheduled[-1]["day"] == D("2024-02-29")
    raw["events"].append(event(2, "commitment", "essential", 600, due="2024-03-05"))
    assert calc(raw).scheduled[-1]["shortfall"]


def test_checkpoints():
    raw = source()
    raw["postings"] = [post(-99, "expense", day=START), post(411, "income")]
    full = calc(raw)
    raw["prefix"] = [dict(day=START, account_id=A, delta=-99)]
    raw["postings"].pop(0)
    assert calc(raw, END).history[-1] == full.history[-1]


def test_missing_dates_and_stale():
    raw = source()
    raw["events"] = [event(1, "asset", "investment", 500, "2023-01-01")]
    raw["imports"][0]["starts"] = "2024-02-04"
    s = calc(raw)
    assert s.quality["missing"] == [(A, D(START), D("2024-02-03"))]
    assert s.quality["stale"] == [1]
    assert s.indicators["Savings rate"].reason


def test_linked_account_and_archive():
    raw = source(None)
    raw["events"] = [
        scope(),
        dict(event(2, "account", "current", 150, entity=A), account_id=A),
        dict(event(3, "account", "current", None, END, A, archived=True), account_id=A),
    ]
    s = calc(raw)
    assert s.history[0].net_worth == 150 and not s.positions


@pytest.mark.parametrize(
    "kind,cls,minor",
    [
        ("asset", "cash", -1),
        ("debt", "education loan", 2.5),
        ("commitment", "essential", 300),
        ("reserve", "emergency fund", None),
        ("scope", "register complete", 100),
    ],
)
def test_invalid(kind, cls, minor):
    with pytest.raises(ValidationError):
        Change(
            kind=kind,
            entity=A,
            revision=0,
            effective=END,
            request_id=B,
            data=dict(currency="INR", label="Test", class_name=cls, minor=minor),
        )


def test_protected():
    with TestClient(app) as c:
        assert c.get("/v1/twin/state?currency=INR").status_code == 401
        assert c.post("/v1/twin/events", json={}).status_code == 401


def test_identity_collision_suppresses_wealth():
    raw = source()
    asset = event(2, "asset", "cash", 100)
    asset["data"]["label"] = "BANK"
    raw["events"] = [scope(), asset]
    out = calc(raw)
    assert out.history[-1].net_worth is None and out.history[-1].liquidity is None


def test_valuation_restatement_and_stability():
    raw = source()
    raw["events"] = [
        scope(),
        event(2, "asset", "investment", 10),
        event(3, "asset", "investment", 50, END, str(UUID(int=12))),
        event(4, "asset", "investment", 70, END, str(UUID(int=12))),
    ]
    raw["postings"] = [post(-300, "expense", day=START)]
    out = calc(raw)
    assert out.history[-2].net_worth == 9710 and out.history[-1].net_worth == 9770
    stability = out.indicators["Cash flow stability"]
    assert (stability.numerator, stability.denominator) == (3, 4)


def test_unknown_asset_is_not_zero_and_no_implicit_debt_payment():
    raw = source()
    raw["events"] = [
        scope(),
        event(2, "asset", "other asset", None),
        event(3, "debt", "credit card", 300),
    ]
    raw["postings"] = [post(-250, "expense", "Principal")]
    s = calc(raw)
    assert s.history[-1].debt == 300 and s.history[-1].net_worth is None


def test_reserve_is_not_a_second_asset():
    raw = source()
    raw["events"] = [scope(), event(2, "reserve", "emergency fund", 1000)]
    current = calc(raw).history[-1]
    assert (current.net_worth, current.liquidity) == (10000, 9000)
