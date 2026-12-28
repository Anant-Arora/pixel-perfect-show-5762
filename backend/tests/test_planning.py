from datetime import date, datetime, timezone
from uuid import UUID
import pytest
from app.planning.model import Source, Plan, Goal
from app.planning.engine import compare, occurs

D = date.fromisoformat
S = Source(
    account=UUID(int=1),
    day=D("2024-01-30"),
    known=datetime(2024, 1, 30, tzinfo=timezone.utc),
    currency="INR",
    zone="Asia/Kolkata",
    scale=2,
    ledger=3,
    twin=6,
    generation=1,
    opening=12000,
    reserved=2000,
    goals=(),
    dues=(),
)
G = Goal(
    id=UUID(int=2),
    name="School",
    target=8000,
    funded=2000,
    deadline=D("2024-02-29"),
    planned=3000,
)


def plan(*events, **kw):
    return Plan(alternatives=[dict(name="Choice", events=events)], **kw)


def event(kind, amount=0, **kw):
    return dict(start="2024-01-31", kind=kind, amount=amount, **kw)


def test_calendar_and_cash():
    p = plan(
        event("rent", 300, repeat="monthly"),
        event("purchase", 12000),
        horizon=61,
        assumptions=dict(income=200, payday=31),
    )
    a, b = compare(S, p)
    assert a.closing == 12600 and b.closing == -300 and b.shortfall == D("2024-01-31")
    assert b.monthly == {"2024-01": -12100, "2024-02": -100, "2024-03": -100}
    assert (
        b.cost_delta == 12900
        and b.net == sum(b.monthly.values()) == b.closing - S.opening
    )
    assert occurs(D("2023-01-31"), D("2023-02-28"), "monthly")


def test_delay_not_lost_or_duplicated():
    p = plan(
        event("delay", delay=3),
        event("emergency", 13000),
        assumptions=dict(income=5000, payday=31),
    )
    a, b = compare(S, p)
    assert (
        b.cash_delta == -13000
        and b.timeline[2][1] == -1000
        and b.timeline[3][1] == 4000
    )
    assert b.recovery == 3000 and not a.shortfall


@pytest.mark.parametrize("h", [30, 90, 180])
def test_interruption(h):
    a, b = compare(
        S,
        plan(
            event("pause", until="2024-12-31"),
            horizon=h,
            assumptions=dict(income=500, essential=2900),
        ),
    )
    assert b.net == -b.spending and a.net > b.net and b.monthly["2024-02"] == -2900


def test_priority_minima_and_earmarks():
    g = G.model_copy(
        update=dict(id=UUID(int=3), name="Reserve", priority=4, minimum=1000, funded=0)
    )
    s = S.model_copy(update=dict(goals=(g, G)))
    a, b = compare(s, plan(event("purchase", 6000), assumptions=dict(surplus=3500)))
    assert [x.funded for x in a.goals] == [7000, 2000]
    assert a.closing == 12000 and a.available == 3000
    assert b.available == 2000 and b.minimum == 2000 and b.bindings[-1].amount == 1000
    assert a.goals[0].required == 3000 and not a.goals[0].completion
    assert sum(x.funded for x in b.goals) + b.available == b.closing


@pytest.mark.parametrize(
    "changes,status,required",
    [
        ({}, "Funded", 3000),
        ({"planned": 0}, "Underfunded", 3000),
        ({"deadline": S.day}, "Expired", None),
        ({"funded": 8000}, "Funded", 0),
        ({"maximum": 100, "planned": 100}, "Maximum too low", 3000),
    ],
)
def test_deadline(changes, status, required):
    a, b = compare(
        S.model_copy(update=dict(goals=(G.model_copy(update=changes),))),
        plan(assumptions=dict(surplus=3500)),
    )
    assert a.goals[0].status == status and a.goals[0].required == required
    assert a.model_copy(update={"name": "Choice"}) == b


def test_paths_and_refund():
    s = S.model_copy(
        update=dict(history=((0, -20), (100, 10), (0, 1000)) * 60, model="p06.1")
    )
    p = plan(
        event("purchase", 100), samples=512, horizon=7, assumptions=dict(budget=100)
    )
    a, b = compare(s, p)
    assert compare(s, p) == [a, b] and b.risk.paired == (-100,) * 3
    assert a.risk.closing == (9220, 10240, 10310)
    assert a.risk.half_change == 0 and a.risk.overrun == 1
    with pytest.raises(ValueError):
        compare(s.model_copy(update={"currency": "USD"}), p)
    with pytest.raises(ValueError):
        compare(S, p)
    with pytest.raises(ValueError):
        compare(s, p.model_copy(update={"horizon": 31}))


def test_savings_override_and_commitment():
    s = S.model_copy(update=dict(goals=(G,), dues=((D("2024-02-01"), "Rent", 500),)))
    a, b = compare(
        s, plan(event("contribution", 6000, goal=G.id), assumptions=dict(surplus=6000))
    )
    assert b.goals[0].delay_days == -29 and a.closing == b.closing == 11500


def test_invalid():
    with pytest.raises(ValueError):
        compare(S, plan(event("pause"), event("delay")))
    with pytest.raises(ValueError):
        plan(samples=513)
    with pytest.raises(ValueError):
        plan(event("purchase", 1.2))


def test_expense_sensitivity():
    p = Plan(
        horizon=29,
        assumptions=dict(essential=2900),
        alternatives=[
            dict(name="Adverse", expense_bps=1500),
            dict(name="Reduced", expense_bps=-1500),
        ],
    )
    a, b, c = compare(S.model_copy(update=dict(day=D("2024-01-31"))), p)
    assert (a.spending, b.spending, c.spending) == (2900, 3335, 2465)


@pytest.mark.parametrize("h", [7, 30])
def test_live_p06_adapter(h):
    from app.api.planning import snapshot
    from .test_forecast import fixture, A
    from fastapi import HTTPException

    p = plan(horizon=h, samples=128)

    def load(s):
        return snapshot(
            (dict(id=A, zone="UTC"), s, True, dict(data=dict(generation=0, goals={}))),
            p,
        )

    s = load(fixture(scheduled=True))
    assert len(s.history) == 180 and s.dues and s.model
    a, b = compare(s, p)
    assert a.risk == b.risk and a.risk.blocks == 181 - h
    for invalid in (fixture(hole=True), fixture(opening=None)):
        with pytest.raises(HTTPException):
            load(invalid)
