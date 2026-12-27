"""All calculations use signed integer minor units and local bank posting dates."""

from calendar import monthrange
from collections import Counter, defaultdict
from datetime import date, timedelta
from statistics import median_low


def signed(row):
    return row["minor"] if row["direction"] == "credit" else -row["minor"]


def totals(rows):
    income = gross = refund = internal = transfer = 0
    for row in rows:
        value = signed(row)
        kind = row["transaction_type"]
        if kind == "internal":
            internal += value
        elif kind == "transfer":
            transfer += value
        elif kind in ("refund", "reversal"):
            refund += value
        elif value > 0:
            income += value
        else:
            gross -= value
    adjusted = gross - refund
    return dict(
        count=len(rows),
        income=income,
        gross=gross,
        refunds=refund,
        expenditure=adjusted,
        savings=income - adjusted,
        internal=internal,
        unresolved_transfers=transfer,
        net=income - adjusted + internal + transfer,
    )


def covered(start, end, imports):
    spans = sorted(
        (
            max(start, date.fromisoformat(i["starts"])),
            min(end, date.fromisoformat(i["ends"])),
        )
        for i in imports
        if i["declared"]
        and not i["receipt"]["rows_rejected"]
        and not i["receipt"].get("balance_warnings")
    )
    seen = 0
    cursor = start.toordinal()
    for lo, hi in spans:
        if hi < lo:
            continue
        seen += max(0, hi.toordinal() - max(lo.toordinal(), cursor) + 1)
        cursor = max(cursor, hi.toordinal() + 1)
    return seen


def reconcile(account, history, imports, start, end, budget=None):
    rows = []
    opening = account.get("opening_minor")
    anchor = date.fromisoformat(account["opening_day"]) if opening is not None else None
    if anchor and start < anchor:
        opening = None
    groups = defaultdict(list)
    categories, merchants = Counter(), Counter()
    for r in history:
        d = date.fromisoformat(r["txn_date"])
        if d < start and opening is not None and d >= anchor:
            opening += signed(r)
        if not start <= d <= end:
            continue
        rows.append(r)
        if r["direction"] == "debit" and r["transaction_type"] not in (
            "internal",
            "transfer",
            "reversal",
        ):
            categories[r["category"]] += r["minor"]
            merchants[r["merchant"]] += r["minor"]
        for key in (
            d.isoformat(),
            d.strftime("%G-W%V"),
            d.strftime("%Y-%m"),
            str(d.year),
        ):
            groups[key].append(r)
    period = totals(rows)
    days = covered(start, end, imports)
    complete = days == (end - start).days + 1
    months = {}
    cursor = start.replace(day=1)
    while cursor <= end:
        key = cursor.strftime("%Y-%m")
        last = cursor.replace(day=monthrange(cursor.year, cursor.month)[1])
        month = totals(groups[key])
        whole = (
            cursor >= start
            and last <= end
            and covered(cursor, last, imports) == last.day
        )
        months[key] = dict(
            spent=month["expenditure"],
            budget=budget,
            complete=whole,
            remaining=budget - month["expenditure"]
            if whole and budget is not None
            else None,
        )
        if last >= end:
            break
        cursor = last + timedelta(days=1)
    return dict(
        account_id=account["id"],
        currency=account["currency"],
        scale=account["scale"],
        zone=account["zone"],
        revision=account["revision"],
        starts=start,
        ends=end,
        covered_days=days,
        coverage="complete" if complete else "incomplete",
        insufficient_history=not rows or not complete,
        imports=[
            i["id"]
            for i in imports
            if i["starts"] <= end.isoformat() and i["ends"] >= start.isoformat()
        ],
        totals=period,
        opening=opening,
        closing=opening + period["net"] if opening is not None else None,
        balance_coverage=bool(
            anchor
            and anchor <= start
            and covered(anchor, end, imports) == (end - anchor).days + 1
        ),
        velocity_ratio=[period["expenditure"], days] if complete else None,
        **breakdown(rows),
        categories=categories,
        merchants=merchants,
        budgets=months,
        aggregates={k: totals(v) for k, v in groups.items()},
    )


def advance(day, months):
    if not months:
        return day + timedelta(days=7)
    y, m = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(y, m + 1, min(day.day, monthrange(y, m + 1)[1]))


def recurring(rows, end):
    streams = defaultdict(list)
    for r in rows:
        if (
            r["merchant"] != "Unknown"
            and r["direction"] == "debit"
            and r["transaction_type"] == "expense"
        ):
            streams[r["merchant"]].append(
                (date.fromisoformat(r["txn_date"]), r["minor"])
            )
    result = []
    for merchant, events in streams.items():
        if len(events) < 3:
            continue
        dates, values = zip(*sorted(events))
        for name, step, tolerance in (
            ("weekly", 0, 1),
            ("monthly", 1, 4),
            ("quarterly", 3, 6),
            ("annual", 12, 7),
        ):
            if any(
                abs((advance(a, step) - b).days) > tolerance
                for a, b in zip(dates, dates[1:])
            ):
                continue
            expected = advance(dates[-1], step)
            typical = median_low(values)
            result.append(
                dict(
                    merchant=merchant,
                    cadence=name,
                    evidence=dates,
                    typical_minor=typical,
                    variable=(max(values) - min(values)) * 10 > typical,
                    price_change_minor=values[-1] - values[-2],
                    next_expected=expected,
                    possible_missed=(end - expected).days > tolerance,
                    status="candidate",
                    limitation="Timing only. Changes and gaps require confirmation.",
                )
            )
            break
    return result


def breakdown(rows):
    """Gross purchase groups for drill-down, using the same exclusions as reconcile."""
    merchants = defaultdict(
        lambda: {"count": 0, "categories": Counter(), "monthly": Counter()}
    )
    categories = defaultdict(Counter)
    for r in rows:
        if r["direction"] != "debit" or r["transaction_type"] in (
            "internal",
            "transfer",
            "reversal",
        ):
            continue
        merchant = merchants[r["merchant"]]
        merchant["count"] += 1
        merchant["categories"][r["category"]] += r["minor"]
        merchant["monthly"][r["txn_date"][:7]] += r["minor"]
        categories[r["category"]][r["txn_date"][:7]] += r["minor"]
    return dict(merchant_details=dict(merchants), category_months=dict(categories))
