"""Pure, integer account projection. No ledger writes or model fitting."""

from calendar import monthrange
from datetime import timedelta
from random import Random
from .model import Explanation, Frequencies, Progress, Result, Branch

DAY = timedelta(days=1)


def occurs(start, d, cadence):
    if d < start:
        return False
    if cadence == "weekly":
        return (d - start).days % 7 == 0
    if cadence == "monthly":
        return d.day == min(start.day, monthrange(d.year, d.month)[1])
    return d == start


def schedule(s, p, b):
    first = s.day + DAY
    last = s.day + p.horizon * DAY
    goals = sorted(
        (g for g in s.goals if not g.archived),
        key=lambda g: (g.priority, g.deadline, g.id),
    )
    ids = {g.id: g for g in goals}
    dues = {}
    for d, _, x in s.dues:
        dues[d] = dues.get(d, 0) + x
    for e in b.events:
        if (
            not first <= e.start <= last
            or e.goal
            and (
                e.goal not in ids
                or not ids[e.goal].minimum <= e.amount <= ids[e.goal].maximum
            )
        ):
            raise ValueError("Check event dates and active goal limits.")
    a = p.assumptions
    rows = []
    for i in range(p.horizon):
        d = first + i * DAY
        n = monthrange(d.year, d.month)[1]
        income = a.income if d.day == min(a.payday, n) else 0
        # Simple annual inflation, apportioned by elapsed day. Exact monthly split.
        cost = (a.essential * (3650000 + i * a.inflation_bps) + 1825000) // 3650000
        expense = cost // n + int(d.day <= cost % n)
        change = extra = 0
        timing = None
        overrides = {}
        for e in b.events:
            if d < e.start or e.until and d > e.until:
                continue
            if e.kind in ("delay", "pause"):
                if d > (e.until or e.start):
                    continue
                if timing is not None:
                    raise ValueError("Overlapping salary windows.")
                timing = e.delay if e.kind == "delay" else -1
            elif occurs(e.start, d, e.repeat):
                if e.kind == "contribution":
                    if (
                        e.goal in overrides
                        or not occurs(first, d, ids[e.goal].frequency)
                        or d > ids[e.goal].deadline
                    ):
                        raise ValueError(
                            "Set contributions on distinct goal funding dates."
                        )
                    overrides[e.goal] = e.amount
                elif e.kind in ("income", "raise", "cut"):
                    change += -e.amount if e.kind == "cut" else e.amount
                else:
                    extra += (
                        -e.amount if e.kind in ("cancel", "reduction") else e.amount
                    )
        due = [
            (g, overrides.get(g.id, g.planned))
            for g in goals
            if d <= g.deadline and occurs(first, d, g.frequency)
        ]
        rows.append(
            (
                d,
                income,
                expense,
                change,
                extra,
                dues.get(d, 0),
                timing,
                due,
                b.expense_bps,
            )
        )
    return goals, rows


def project(s, p, prepared, name, path=None):
    goals, rows = prepared
    a = p.assumptions
    floor = max([s.reserved, a.reserve] + [g.protected for g in goals])
    cash = s.opening
    funds = {g.id: g.funded for g in goals}
    complete = {g.id: s.day for g in goals if g.funded == g.target}
    free = cash - sum(funds.values())
    low = free
    first = s.day if free < 0 else None
    spent = 0
    timeline = []
    bindings = []
    monthly = {}
    later = {}
    room = 0

    def bind(reason, x, g=None):
        if path is None:
            bindings.append(
                Explanation(day=d, reason=reason, amount=x, goal=g.name if g else None)
            )

    for i, (d, income, expense, change, extra, bill, timing, due, rate) in enumerate(
        rows
    ):
        if i == 0 or d.day == 1:
            room = a.surplus
        if path is not None:
            income, expense = path[i]
        if expense > 0 and rate:
            extra += ((expense * abs(rate) + 5000) // 10000) * (1 if rate > 0 else -1)
        if timing:
            if timing > 0:
                later[i + timing] = income
            if income:
                bind("Income postponed" if timing > 0 else "Income interrupted", income)
            income = 0
        # Signed changes are user-specified cash deltas, including refunds.
        inflow = income + change + later.get(i, 0)
        outflow = expense + extra + bill
        spent += outflow
        net = inflow - outflow
        cash += net
        free += net
        if path is None:
            key = d.isoformat()[:7]
            monthly[key] = monthly.get(key, 0) + net
        if change or extra:
            bind("Event net change", change - extra)
        if free < floor:
            bind("Below protected floor before contributions", floor - free)
        need = sum(min(g.minimum, g.target - funds[g.id]) for g, _ in due)
        cap = min(room, max(0, free - floor))
        if need > cap:
            bind("Infeasible minimums • no allocation this date", need - cap)
        else:
            for g, want in due:
                gap = g.target - funds[g.id]
                need -= min(g.minimum, gap)
                x = min(gap, want, cap - need)
                if x < min(gap, want):
                    bind(
                        "Monthly cap" if room <= free - floor else "Liquidity floor",
                        min(gap, want) - x,
                        g,
                    )
                cap -= x
                room -= x
                funds[g.id] += x
                free -= x
                if funds[g.id] == g.target:
                    complete.setdefault(g.id, d)
        if free < 0 and first is None:
            first = d
        low = min(low, free)
        if path is None:
            timeline.append((d, cash, free))
    if path is not None:
        return cash, low, spent, complete
    progress = []
    for g in goals:
        gap = g.target - g.funded
        slots = sum(any(v.id == g.id for v, _ in r[-2]) for r in rows)
        beyond = g.deadline > rows[-1][0]
        if beyond:
            start = s.day + DAY
            slots = (
                (g.deadline - start).days // 7 + 1
                if g.frequency == "weekly"
                else (g.deadline.year - start.year) * 12
                + g.deadline.month
                - start.month
                + int(
                    g.deadline.day
                    >= min(start.day, monthrange(g.deadline.year, g.deadline.month)[1])
                )
            )
        req = 0 if not gap else (gap + slots - 1) // slots if slots else None
        status = (
            "Funded"
            if g.id in complete
            else "Expired"
            if not slots
            else "Maximum too low"
            if req > g.maximum
            else "Deadline beyond run"
            if beyond
            else "Underfunded"
        )
        progress.append(
            Progress(
                id=g.id,
                name=g.name,
                target=g.target,
                funded=funds[g.id],
                remaining=gap,
                required=req,
                completion=complete.get(g.id),
                gap=g.target - funds[g.id],
                status=status,
            )
        )
    return Result(
        name=name,
        closing=cash,
        net=cash - s.opening,
        minimum=low,
        shortfall=first,
        runway=max(0, (first - s.day).days - 1) if first else p.horizon,
        reserve=floor,
        coverage_days=max(0, min(free, floor)) * 30 // a.essential
        if a.essential
        else None,
        recovery=max(0, floor - low),
        available=free,
        budget_left=None if a.budget is None else a.budget - spent,
        spending=spent,
        goals=progress,
        bindings=bindings,
        timeline=timeline,
        monthly=monthly,
    )


def band(xs):
    v = sorted(xs)
    return tuple(v[((len(v) - 1) * q + 50) // 100] for q in (10, 50, 90))


def compare(s, p):
    if p.samples and (
        p.horizon not in (7, 30)
        or s.currency != "INR"
        or len(s.history) < 90
        or not s.model
    ):
        raise ValueError("P06 unavailable. Use deterministic mode.")
    rng = Random(p.seed)
    count = len(s.history) - p.horizon + 1
    offsets = [rng.randrange(count) for _ in range(p.samples)]
    results = []
    for b in (Branch(name="Baseline"), *p.alternatives):
        setup = schedule(s, p, b)
        r = project(s, p, setup, b.name)
        base = results[0] if results else r
        risk = None
        if offsets:
            # Evaluate each distinct observed window at most once per branch.
            cache = {
                i: project(s, p, setup, b.name, s.history[i : i + p.horizon])
                for i in set(offsets)
            }
            draws = [cache[i] for i in offsets]
            if not results:
                reference = draws
            n = len(draws)
            flags = [x[1] < 0 for x in draws]
            risk = Frequencies(
                draws=n,
                blocks=count,
                closing=band(x[0] for x in draws),
                minimum=band(x[1] for x in draws),
                shortfall=sum(flags) / n,
                depleted=sum(x[1] <= 0 for x in draws) / n,
                overrun=None
                if p.assumptions.budget is None
                else sum(x[2] > p.assumptions.budget for x in draws) / n,
                goals={g.name: sum(g.id in x[3] for x in draws) / n for g in setup[0]},
                half_change=abs(sum(flags[: n // 2]) / (n // 2) - sum(flags) / n)
                if n > 1
                else None,
                paired=band(x[0] - y[0] for x, y in zip(draws, reference)),
            )
        goals = [
            g.model_copy(
                update={
                    "delay_days": (g.completion - h.completion).days
                    if g.completion and h.completion
                    else None
                }
            )
            for g, h in zip(r.goals, base.goals)
        ]
        if any(
            abs(x) > 2**53 - 1
            for x in (r.closing, r.minimum, r.spending, r.net, r.recovery)
        ):
            raise ValueError("Amount outside supported range.")
        results.append(
            r.model_copy(
                update=dict(
                    goals=goals,
                    risk=risk,
                    cash_delta=r.net - base.net,
                    cost_delta=r.spending - base.spending,
                    liquidity_delta=r.available - base.available,
                )
            )
        )
    return results
