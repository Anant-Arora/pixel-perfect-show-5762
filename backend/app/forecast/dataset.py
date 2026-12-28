"""Translate an RLS-filtered twin vintage into a single-account observation panel."""

from collections import Counter, defaultdict
from datetime import date
import numpy as np
from app.twin.engine import measurements, due
from .features import ONE, Series, patterns


def panel(state, h, single):
    n = len(state.history)
    seen = np.ones(n, bool)
    for _, lo, hi in state.quality["missing"]:
        seen[(lo - state.starts).days : (hi - state.starts).days + 1] = False
    active = {e.entity: e for e in state.events if e.kind == "commitment"}
    obligations = [e.data for e in active.values() if not e.data.archived]
    dates = [state.ends + ONE * i for i in range(1, h + 1)]
    schedule = np.array(
        [sum(v.minor for v in obligations if due(v, d)) for d in dates], dtype=np.int64
    )
    if obligations and not single:
        return (
            None,
            {},
            schedule,
            "Assign currency-wide obligations to an account before forecasting.",
        )
    if any(v.class_name == "debt service" for v in obligations):
        return None, {}, schedule, "Split principal and interest before forecasting."
    if sum(int(r["minor"]) for r in state.evidence) > 2**52:
        return None, {}, schedule, "Outside supported forecast range."
    byday = defaultdict(list)
    names = {"Groceries"}
    for r in state.evidence:
        d = date.fromisoformat(r["txn_date"])
        if not state.starts <= d <= state.ends:
            continue
        byday[d].append(r)
        if measurements([r])["expenditure"]:
            names.add(r["category"] or "Uncategorized")
    cats = ("Groceries", *sorted(names - {"Groceries"}))
    matrix = np.zeros((n, len(cats) + 1), dtype=np.int64)
    visits = defaultdict(list)
    merchants = Counter()
    counts = np.zeros(n, dtype=int)
    invalid = {}
    for i, day in enumerate(state.history):
        rows = byday[day.day]
        counts[i] = len(rows)
        unmatched = [v.minor for v in obligations if due(v, day.day)]
        for amount in set(unmatched):
            if sum(
                r["minor"] == amount and r["direction"] == "debit" for r in rows
            ) > unmatched.count(amount):
                invalid[i] = "Ambiguous payment match. Review scheduled expenses."
        for r in rows:
            m = measurements([r])
            x = m["expenditure"]
            if m.get("capital"):
                invalid[i] = "Capital flows require separate assumptions."
            if r["transaction_type"] == "transfer" or m.get("financing_in"):
                invalid[i] = "Resolve transfers or financing before forecasting."
            matrix[i, 0] += m["income"]
            if not x:
                continue
            if x in unmatched:
                unmatched.remove(x)
                continue
            matrix[i, 1 + cats.index(r["category"] or "Uncategorized")] += x
            if i >= n - 30 and x > 0:
                visits[r["merchant"]].append(x)
                merchants[r["merchant"]] += x
        if unmatched:
            invalid[i] = (
                "Review unmatched historical commitments to prevent double counting."
            )
    hist = Series(state.starts, matrix, cats, seen, counts).at(n)
    problem = next((v for i, v in invalid.items() if i >= n - len(hist.flows)), None)
    stats = (
        patterns(hist, merchants, visits, state.scale) if len(hist.flows) >= 60 else {}
    )
    return hist, stats, schedule, problem
