"""Replay a single owner/currency vintage. Posted cash and scheduled assumptions never mix."""

from calendar import monthrange
from collections import Counter, defaultdict
from datetime import date, timedelta
from app.ledger.facts import signed, totals, recurring
from app.ledger.ingest import SCALES
from .model import State, Day, Metric, Position, Event

ONE = timedelta(days=1)
parse = date.fromisoformat
ESSENTIAL = {"Groceries", "Rent", "Utilities", "Healthcare", "Education"}


def exact(values):
    items = list(values)
    return None if None in items else sum(items)


def difference(a, b):
    return None if a is None or b is None else b - a


def due(v, d):
    start = v.due
    if d < start or v.until and d > v.until:
        return False
    if v.cadence == "once":
        return d == start
    if v.cadence == "weekly":
        return (d - start).days % 7 == 0
    months = (d.year - start.year) * 12 + d.month - start.month
    return months % {"monthly": 1, "quarterly": 3, "annual": 12}[
        v.cadence
    ] == 0 and d.day == min(start.day, monthrange(d.year, d.month)[1])


def measurements(rows):
    """Keep P03 posted net while separating financing and capital from consumption."""
    f = totals(rows)
    extra = Counter()
    for r in rows:
        value = signed(r)
        tag = (r.get("subcategory") or "").lower()
        kind = r["transaction_type"]
        if kind == "income" and tag in ("loan proceeds", "asset sale"):
            f["income"] -= value
            extra["financing_in"] += value
        if kind != "expense":
            continue
        if tag in ("principal", "interest", "debt service"):
            extra["service"] -= value
        if (
            tag in ("principal", "asset purchase")
            or r["category"] == "Savings and investments"
        ):
            extra["capital"] -= value
            f["expenditure"] += value
        elif r["category"] in ESSENTIAL or tag == "essential":
            extra["essential"] -= value
    return {
        **f,
        "savings": f["income"] - f["expenditure"],
        "external": f["net"] - f["internal"],
        **extra,
    }


def indicators(days, flows, complete, rows, history, recurring_cost):
    result = {}

    def ratio(key, n, d, definition, ok=True):
        reason = None
        if not ok:
            reason = "Insufficient covered observations"
        elif n is None or d is None:
            reason = "Missing input"
        elif d <= 0:
            reason = "No positive denominator"
        result[key] = Metric(
            numerator=n, denominator=d, definition=definition, reason=reason
        )

    inc = flows["income"]
    spend = flows["expenditure"]
    ratio(
        "Savings rate",
        flows["savings"],
        inc,
        "Eligible savings / eligible income",
        complete,
    )
    ratio(
        "Essential share",
        flows.get("essential", 0),
        flows["gross"] - flows.get("capital", 0),
        "Essential debits / consumption debits",
        complete,
    )
    ratio(
        "Debt servicing",
        flows.get("service", 0),
        inc,
        "Tagged principal and interest / income",
        complete,
    )
    ratio(
        "Fixed commitments",
        sum(x.scheduled for x in history),
        inc,
        "Confirmed dues in period / income",
        complete,
    )
    ratio(
        "Recurring burden",
        recurring_cost,
        inc,
        "Confirmed repeating dues / income",
        complete,
    )
    sources = Counter()
    for r in rows:
        if r["transaction_type"] == "income" and (
            r.get("subcategory") or ""
        ).lower() not in ("loan proceeds", "asset sale"):
            sources[r["merchant"]] += r["minor"]
    ratio(
        "Income concentration",
        max(sources.values(), default=0),
        inc,
        "Largest identified payer / income",
        complete and "Unknown" not in sources,
    )
    liquid = history[-1].liquidity
    ratio(
        "Liquidity coverage",
        liquid,
        spend,
        "Available cash / period spending",
        complete,
    )
    ratio(
        "Emergency months",
        None if liquid is None else liquid * days,
        30 * flows.get("essential", 0),
        "Available cash / 30 days of essential spending",
        complete and days >= 30,
    )
    ratio(
        "Runway days",
        None if liquid is None else liquid * days,
        spend,
        "Available cash / daily spending at zero income",
        complete and days >= 30,
    )
    first, last = history[0].net_worth, history[-1].net_worth
    ratio(
        "Net worth growth",
        difference(first, last),
        first,
        "Change / first close",
        complete and days > 1,
    )
    for key, attr in (
        ("Income variability", "income"),
        ("Expense variability", "spending"),
        ("Cash flow instability", "cash_flow"),
    ):
        xs = [getattr(t, attr) for t in history]
        total = sum(xs)
        ratio(
            key,
            sum(abs(x * days - total) for x in xs),
            days * sum(map(abs, xs)),
            "Mean absolute deviation / mean absolute daily " + attr.replace("_", " "),
            complete and days >= 30,
        )
    # Fraction of fully observed weeks with nonnegative external cash flow.
    weeks = days // 7
    ratio(
        "Cash flow stability",
        sum(
            sum(d.cash_flow for d in history[i : i + 7]) >= 0
            for i in range(0, 7 * weeks, 7)
        ),
        weeks,
        "Nonnegative seven-day blocks / full seven-day blocks from start",
        complete and weeks >= 4,
    )
    return result


def missing(accounts, imports, start, end):
    spans = defaultdict(list)
    for i in imports:
        receipt = i["receipt"]
        if (
            i["declared"]
            and not receipt["rows_rejected"]
            and not receipt.get("balance_warnings")
        ):
            spans[i["account_id"]].append((parse(i["starts"]), parse(i["ends"])))
    gaps = []
    for aid in accounts:
        cursor = start
        for lo, hi in sorted(spans[aid]):
            if lo > end:
                break
            if cursor < lo:
                gaps.append((aid, cursor, lo - ONE))
            cursor = max(cursor, min(end, hi) + ONE)
        if cursor <= end:
            gaps.append((aid, cursor, end))
    return gaps


def replay(raw, owner, currency, start, end):
    accounts = {a["id"]: a for a in raw["accounts"] or []}
    rows = raw["postings"] or []
    imports = raw["imports"] or []
    events = [Event.model_validate(e) for e in raw["events"] or []]
    deltas = defaultdict(Counter)
    postings = defaultdict(list)
    updates = defaultdict(list)
    for x in raw["prefix"] or []:
        deltas[parse(x["day"])][x["account_id"]] += x["delta"]
    for r in rows:
        d = parse(r["txn_date"])
        postings[d].append(r)
        deltas[d][r["account_id"]] += signed(r)
    for e in events:
        updates[e.effective].append(e)
    first = {
        k: parse(a["opening_day"]) if a.get("opening_day") else None
        for k, a in accounts.items()
    }
    balances = {k: None for k in accounts}
    dates = set(deltas) | set(updates) | {v for v in first.values() if v and v <= end}
    n = (end - start).days + 1
    dates.update(start + ONE * j for j in range(n))
    register = {}
    anchors = {}
    history = []
    issues = set()
    stale = []
    recurring_cost = 0
    active_ids = set(accounts)
    account_names = {a["label"].strip().casefold() for a in accounts.values()}
    schedule = []
    for d in sorted(dates):
        for aid, day in first.items():
            if d == day:
                balances[aid] = accounts[aid]["opening_minor"]
        for e in updates[d]:
            k = str(e.entity)
            register[k] = e
            if e.kind == "account":
                if e.data.archived:
                    active_ids.discard(k)
                else:
                    active_ids.add(k)
                if e.data.minor is not None and not e.data.archived:
                    if balances[k] is not None and balances[k] != e.data.minor:
                        issues.add("Balance reset differs from replay")
                    balances[k] = e.data.minor
                    anchors[k] = e
        opening = exact(balances[k] for k in active_ids) if active_ids else None
        for k, value in deltas[d].items():
            if balances[k] is not None:
                balances[k] += value
            if k not in active_ids:
                issues.add("Activity on archived account")
        if d < start:
            continue
        active = [e for e in register.values() if not e.data.archived]
        assets = [e for e in active if e.kind == "asset"]
        debts = [e for e in active if e.kind == "debt"]
        confirmed = any(e.kind == "scope" for e in active)
        reserve = sum(e.data.minor for e in active if e.kind == "reserve")
        closing = exact(balances[k] for k in active_ids) if active_ids else None
        collision = any(
            e.data.label.strip().casefold() in account_names for e in assets
        )
        if collision:
            issues.add("Holding matches a ledger label. Review possible overlap")
        cash = [e.data.minor for e in assets if e.data.class_name == "cash"]
        liquid = (
            exact([balances[k] for k in active_ids] + cash)
            if active_ids or cash
            else None
        )
        total = (
            exact([balances[k] for k in active_ids] + [e.data.minor for e in assets])
            if active_ids or assets or confirmed
            else None
        )
        if collision:
            total = liquid = None
        debt = exact(e.data.minor for e in debts) if debts or confirmed else None
        worth = difference(debt, total) if confirmed else None
        dues = [e for e in active if e.kind == "commitment" and due(e.data, d)]
        recurring_cost += sum(e.data.minor for e in dues if e.data.cadence != "once")
        for e in dues:
            schedule.append(
                dict(
                    day=d,
                    event=e.id,
                    amount=e.data.minor,
                    label=e.data.label,
                    kind="confirmed",
                )
            )
        flow = measurements(postings[d])
        history.append(
            Day(
                day=d,
                opening=opening,
                closing=closing,
                net_worth=worth,
                liquidity=difference(reserve, liquid),
                liquid=liquid,
                assets=total,
                debt=debt,
                reserved=reserve,
                cash_flow=flow["external"],
                income=flow["income"],
                spending=flow["expenditure"],
                savings=flow["savings"],
                scheduled=sum(e.data.minor for e in dues),
                events=[e.id for e in updates[d]],
                postings=len(postings[d]),
            )
        )
    positions = []
    for aid in sorted(active_ids):
        a = accounts[aid]
        day = anchors[aid].effective if aid in anchors else first[aid]
        if day and day > end:
            day = None
        if not day:
            issues.add("Missing opening balance")
        positions.append(
            Position(
                entity=aid,
                kind="account",
                label=a["label"],
                class_name=register[aid].data.class_name
                if aid in register
                else "ledger",
                minor=balances[aid],
                evidence=str(anchors[aid].id) if aid in anchors else aid,
                effective=day,
                age_days=(end - day).days if day else None,
            )
        )
    for e in active:
        if e.kind in ("scope", "account"):
            continue
        age = (end - e.effective).days
        if e.data.minor is None:
            issues.add("Unknown valuation")
        if e.kind in ("asset", "debt") and age > 90:
            stale.append(e.id)
        positions.append(
            Position(
                entity=str(e.entity),
                label=e.data.label,
                kind=e.kind,
                class_name=e.data.class_name,
                minor=e.data.minor,
                evidence=str(e.id),
                effective=e.effective,
                age_days=age,
            )
        )
    # Known commitments are shown separately. No automatic future ledger postings.
    scenario = history[-1].liquidity
    for offset in range(1, 31):
        d = end + ONE * offset
        for e in active:
            if e.kind == "commitment" and due(e.data, d):
                if scenario is not None:
                    scenario -= e.data.minor
                schedule.append(
                    dict(
                        day=d,
                        event=e.id,
                        amount=e.data.minor,
                        label=e.data.label,
                        kind="due only",
                        remaining=scenario,
                        shortfall=scenario is not None and scenario < 0,
                    )
                )
    gaps = missing(accounts, imports, start, end)
    if raw.get("review_count"):
        issues.add("Duplicate or ambiguous import rows excluded")
    if not confirmed:
        issues.add("Asset and liability inventory unconfirmed")
    if not raw["revision"]:
        issues.add("No history at information cutoff")
    if not accounts or gaps:
        issues.add("Incomplete statement coverage")
    if stale:
        issues.add("Valuation older than 90 days")
    anchor_gaps = []
    for p in positions:
        if p.kind == "account" and p.effective and p.effective < start:
            anchor_gaps.extend(missing([p.entity], imports, p.effective, start - ONE))
    if anchor_gaps:
        issues.add("Balance history has gaps before this period")
    if n < 30:
        issues.add("Fewer than 30 days")
    if any(i["receipt"].get("balance_warnings") for i in imports):
        issues.add("Statement balance mismatch")
    candidates = recurring(rows, end)
    if candidates:
        issues.add("Estimated recurrence requires review")
    flow = measurements(rows)
    if any(r["transaction_type"] == "transfer" for r in rows):
        issues.add("Unresolved transfer")
    if flow["internal"]:
        issues.add("Internal transfers do not offset in period")
    if any(r["category"] == "Uncategorized" for r in rows):
        issues.add("Unclassified activity")
    complete = bool(accounts) and not gaps
    metrics = indicators(n, flow, complete, rows, history, recurring_cost)
    if anchor_gaps or stale or "Balance reset differs from replay" in issues:
        for key in (
            "Liquidity coverage",
            "Emergency months",
            "Runway days",
            "Net worth growth",
        ):
            metrics[key].reason = "Incomplete balance or valuation evidence"
    quality = dict(
        reasons=sorted(issues),
        complete=not issues,
        missing=gaps,
        anchor_gaps=anchor_gaps,
        duplicate_candidates=raw.get("review_count", 0),
        stale=stale,
        scope_confirmed=confirmed,
        excluded_rows=sum(i["receipt"]["rows_rejected"] for i in imports),
        minimum_liquidity=min(
            (x.liquidity for x in history if x.liquidity is not None), default=None
        ),
    )
    changes = {
        key: difference(getattr(history[0], key), getattr(history[-1], key))
        for key in (
            "assets",
            "debt",
            "net_worth",
            "liquid",
            "reserved",
            "liquidity",
            "income",
            "spending",
        )
    }
    return State(
        owner=owner,
        currency=currency,
        scale=SCALES[currency],
        revision=raw["revision"],
        ledger_revisions={k: a["revision"] for k, a in accounts.items()},
        known=raw["known"],
        starts=start,
        ends=end,
        positions=positions,
        events=events,
        history=history,
        changes=changes,
        quality=quality,
        indicators=metrics,
        period=flow,
        evidence=rows,
        imports=imports,
        corrections=raw["edits"] or [],
        candidates=candidates,
        scheduled=schedule,
    )
