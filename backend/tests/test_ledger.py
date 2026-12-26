"""Independent synthetic oracles for the P03 contracts."""

from datetime import date
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.ledger.ingest import parse, identify, money
from app.ledger.facts import reconcile, totals, recurring
from app.ledger.service import quality_report
from app.preprocessing.loader import load_and_validate_csv
from main import app

A = dict(
    id="fixture",
    currency="INR",
    zone="Asia/Kolkata",
    scale=2,
    opening_minor=20000,
    opening_day="2024-01-01",
    revision=4,
)


def read(csv, **options):
    return parse(csv.encode(), A, {}, options)["rows"]


def test_original():
    blob = (Path(__file__).parent / "sample_data/messy_test.csv").read_bytes()
    result = parse(blob, A, {}, {})
    assert (result["starts"], result["ends"]) == ("2026-01-01", "2026-03-31")
    rows = result["rows"]
    assert len(rows) == 38
    assert [r["line"] for r in rows if r.get("error") == "out_of_period"] == [42]
    assert rows[1]["fingerprint"] != rows[2]["fingerprint"]
    assert rows[4]["fingerprint"] == rows[5]["fingerprint"]
    assert rows[0]["minor"] == 45000 and rows[1]["warning"] == "balance_mismatch"
    assert not any(x in str(rows) for x in ("@ybl", "400100100101", "SHARMA", "XXXXXX"))


@pytest.mark.parametrize(
    "csv,opts,expected",
    [
        (
            'Txn Date,Narration,Withdrawal Amt,Deposit Amt\n29/02/2024,Swiggy,"1,23,456.70",',
            {},
            12345670,
        ),
        (
            "posting date;memo;value\n02/29/2024;Uber;-1.234,51",
            dict(decimal_comma=True),
            123451,
        ),
        ("Booked\tType\tAmount\tPayee\n2024-02-29\tDR\t10.99\tNetflix", {}, 1099),
        (
            "When,Where,Out\n29-Feb-2024,Amazon,2.91",
            dict(mapping={"date": "When", "description": "Where", "debit": "Out"}),
            291,
        ),
    ],
)
def test_layouts(csv, opts, expected):
    (row,) = read(csv, **opts)
    assert (row["minor"], row["date"], row["direction"]) == (
        expected,
        "2024-02-29",
        "debit",
    )


@pytest.mark.parametrize(
    "csv,code",
    [
        ("date,amount\n2026-02-29,12", "date"),
        ("date,amount\n2024-01-01,1e4", "amount"),
        ("date,amount\n2024-01-01,0.001", "precision_or_range"),
        ("date,amount,currency\n2024-01-01,12,USD", "currency"),
        ("date,debit,credit\n2024-01-01,1,2", "direction"),
        ("date,amount,type\n2024-01-01,-51,CR", "direction"),
        ("date,amount,type\n2024-01-01,51,", "direction"),
        ("date,amount\n2024-01-01,1,2", "shape"),
    ],
)
def test_quarantine(csv, code):
    assert read(csv, starts=date(2024, 1, 1), ends=date(2026, 12, 31)) == [
        dict(line=2, error=code)
    ]


@pytest.mark.parametrize(
    "csv",
    [
        'date,amount\n"2026-01-01,1',
        "a,b\n1,2",
        "date,date,amount\nX,Y,1",
        "period: unknown\ndate,amount\n2024-02-01,1",
    ],
)
def test_bad_file(csv):
    with pytest.raises(ValueError):
        read(csv)


def test_limits_and_scales():
    assert money("1.125", "KWD") == 1125
    with pytest.raises(ValueError):
        money("1.2", "JPY")
    blob = b"one\ntwo\nthree\ndate,amount\n" + b"2026-01-01,1\n" * 10001
    assert not load_and_validate_csv(blob)[1]["valid"]
    with pytest.raises(ValueError, match="row_limit"):
        parse(blob, A, {}, {})


@pytest.mark.parametrize(
    "s,m",
    [
        ("AMZN Mktp", "Amazon"),
        ("flipkart", "Flipkart"),
        ("swiggy", "Swiggy"),
        ("zomato", "Zomato"),
        ("uber", "Uber"),
        ("netflx", "Netflix"),
        ("spotify", "Spotify"),
        ("person@upi", "Unknown"),
    ],
)
def test_alias(s, m):
    assert identify(s, "debit", "abc", {})[0] == m


def test_time_boundary_and_monthly_budget():
    rows = read(
        "date,amount,description\n2024-01-31T16:00:00Z,-10.02,Uber\n2024-01-31T19:00:00Z,-1.01,Swiggy\n2024-02-29,0.08,refund"
    )
    posted = [dict(r, txn_date=r["date"], transaction_type=r["kind"]) for r in rows]
    imports = [
        dict(
            id="one",
            declared=True,
            starts="2024-01-01",
            ends="2024-02-29",
            receipt=dict(rows_rejected=0),
        )
    ]
    args = (date(2024, 1, 1), date(2024, 2, 29), 1200)
    r = reconcile(A, posted, imports, *args)
    assert r["budgets"]["2024-01"]["remaining"] == 198
    assert r["budgets"]["2024-02"]["remaining"] == 1107
    assert r["velocity_ratio"] == [1095, 60] and r["closing"] == 18905
    assert r["aggregates"]["2024"]["net"] == -1095
    assert r["aggregates"]["2024-W05"]["gross"] == 1103
    gap = reconcile(A, posted, [], *args)
    assert (
        gap["velocity_ratio"] is None and gap["budgets"]["2024-01"]["remaining"] is None
    )


def test_reconciliation():
    rows = read(
        "date,amount,description\n"
        + "".join(
            "2026-01-02," + s + "\n"
            for s in (
                "100,salary",
                "-20,food",
                "5,refund",
                "2,reversal",
                "-150,self transfer",
                "150,internal transfer",
                "-3,neft",
            )
        )
    )
    result = totals([dict(r, transaction_type=r["kind"]) for r in rows])
    assert result == dict(
        count=7,
        income=10000,
        gross=2000,
        refunds=700,
        expenditure=1300,
        savings=8700,
        internal=0,
        unresolved_transfers=-300,
        net=8400,
    )
    for r in rows:
        r["status"] = "ready"
    assert quality_report({"rows": rows})["quality"]["net_minor"] == 8400


@pytest.mark.parametrize(
    "dates,cadence",
    [
        (["2024-01-01", "2024-01-08", "2024-01-15"], "weekly"),
        (["2024-01-31", "2024-02-29", "2024-03-31"], "monthly"),
        (["2024-01-31", "2024-04-30", "2024-07-31"], "quarterly"),
        (["2024-02-29", "2025-02-28", "2026-02-28"], "annual"),
    ],
)
def test_cadence(dates, cadence):
    rows = [
        dict(
            merchant="Netflix",
            direction="debit",
            txn_date=d,
            minor=n,
            transaction_type="expense",
        )
        for d, n in zip(dates, (100, 100, 130))
    ]
    assert not recurring(rows[:2], date(2028, 1, 1))
    (hit,) = recurring(rows, date(2028, 1, 1))
    assert hit["cadence"] == cadence and hit["possible_missed"] and hit["variable"]
    assert hit["price_change_minor"] == 30 and hit["status"] == "candidate"


def test_no_anonymous_ledger():
    with TestClient(app) as c:
        for path in ("", "/" + str(uuid4()) + "/transactions"):
            assert c.get("/v1/accounts" + path).status_code == 401


def test_dashboard_groups_reconcile():
    from app.ledger.facts import breakdown

    base = dict(
        direction="debit",
        merchant="Transit",
        category="Transport",
        minor=123,
        transaction_type="expense",
        txn_date="2026-01-01",
    )
    groups = breakdown(
        [
            base,
            dict(base, txn_date="2026-02-02"),
            dict(base, transaction_type="internal"),
            dict(base, direction="credit"),
        ]
    )
    assert groups["merchant_details"]["Transit"]["count"] == 2
    assert groups["merchant_details"]["Transit"]["categories"]["Transport"] == 246
    assert groups["category_months"]["Transport"] == {"2026-01": 123, "2026-02": 123}
