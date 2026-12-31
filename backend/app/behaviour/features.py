"""Posted-day windows. No device time, inferred intent or journal access."""
from collections import Counter, defaultdict
from datetime import date, timedelta
from statistics import median_low

from app.ledger.facts import covered, recurring, totals

DAY = timedelta(days=1)


def window(rows, start, end):
    return [r for r in rows if str(start) <= r["txn_date"] <= str(end)]


def purchases(rows):
    return [r for r in rows if r["transaction_type"] == "expense" and r["direction"] == "debit"]


def ratio(a, b):
    return round(a / b, 5) if b else None


def candidate(row, history, labels):
    # Past labels only, never infer from size. Held for confirmation.
    votes = Counter(labels.get(str(r["id"]), {}).get("intent") for r in history
                    if r["txn_date"] < row["txn_date"] and r["merchant"] == row["merchant"]
                    and r["category"] == row["category"] and r["merchant"] != "Unknown")
    counts = {k: votes[k] for k in ("planned", "unplanned", "recurring")}
    n = sum(counts.values())
    best = max(counts, key=counts.get)
    return dict(suggestion=best if n >= 10 and counts[best]*5 >= 4*n else "unknown",
                earlier_matching_labels=counts)


def period(rows, imports, labels, start, end, small):
    sample = window(rows, start, end)
    days = (end-start).days + 1
    observed = covered(start, end, imports)
    gross = purchases(sample)
    pay = {date.fromisoformat(r["txn_date"]) for r in sample if r["transaction_type"] == "income"}
    by_day, categories, merchants, counts, intents, purposes = (Counter() for _ in range(6))
    small_groups = defaultdict(list)
    for r in gross:
        value, merchant = r["minor"], r["merchant"]
        label = labels.get(str(r["id"]), {})
        intents[label.get("intent","unknown")] += value
        purposes[label.get("need","unknown")] += value
        by_day[date.fromisoformat(r["txn_date"])] += value
        categories[r["category"]] += value
        merchants[merchant] += value
        counts[merchant] += 1
        if value <= small and merchant != "Unknown":
            small_groups[merchant].append(value)
    total = sum(categories.values())
    dates = [start+i*DAY for i in range(days)]
    daily = [by_day[d] for d in dates]
    middle = median_low(daily)
    def rate(test):
        group = [by_day[d] for d in dates if test(d)]
        return dict(days=len(group), spend=sum(group), per_day=ratio(sum(group), len(group)) if observed==days else None)
    return dict(start=str(start), end=str(end), days=days, covered=observed,
                complete=observed==days, gross=total, count=len(gross), active_days=len(by_day),
                per_day=ratio(len(gross), days) if observed==days else None,
                average=ratio(total,len(gross)), categories=dict(categories), intent=dict(intents),
                need=dict(purposes), discretionary_share=ratio(purposes["discretionary"],total),
                top_merchant_share=ratio(max(merchants.values(),default=0),total),
                top_category_share=ratio(max(categories.values(),default=0),total),
                repeats={m:n for m,n in counts.items() if n>=2 and m!="Unknown"},
                repeated_small=sum(sum(g) for g in small_groups.values() if len(g)>1),
                weekend=rate(lambda d:d.weekday()>=5), weekday=rate(lambda d:d.weekday()<5),
                income_day=rate(pay.__contains__), other_day=rate(lambda d:d not in pay),
                first_half=rate(lambda d:d.day<=15), second_half=rate(lambda d:d.day>15),
                daily_median=middle if observed==days else None,
                daily_mad=median_low([abs(x-middle) for x in daily]) if observed==days else None)


def budget_left(rows, imports, today, budget):
    start = today.replace(day=1)
    if budget and covered(start,today,imports)==today.day:
        return budget-totals(window(rows,start,today))["expenditure"]


def analyse(rows, imports, labels, today, small, history):
    def span(i):
        return period(rows,imports,labels,today-(27+i)*DAY,today-i*DAY,small)
    now, prev = span(0), span(28)
    compare = now["complete"] and prev["complete"]
    recent = window(rows,today-89*DAY,today)
    streams = recurring(recent,today)
    names = {s["merchant"] for s in streams}
    burden = sum(r["minor"] for r in purchases(window(rows,today-27*DAY,today)) if r["merchant"] in names)
    savings = []
    contributions = Counter()
    last = {}
    for h in history:
        goal = h["goal"]
        k = goal["id"]
        if k in last and goal["funded"] > last[k]:
            contributions[h["day"]] += goal["funded"]-last[k]
        last[k] = goal["funded"]
    for i in range(0,56,7):
        start, end = today-(i+6)*DAY,today-i*DAY
        if covered(start,end,imports)==7:
            savings.append(dict(end=str(end), savings=totals(window(rows,start,end))["savings"],
                                funding_increases=sum(n for d,n in contributions.items() if str(start)<=d<=str(end))))
    return dict(current=now, previous=prev, comparable=compare, small_limit=small,
                velocity_change=ratio(now["gross"]-prev["gross"],prev["gross"]) if compare else None,
                category_delta={k:now["categories"].get(k,0)-prev["categories"].get(k,0)
                                for k in sorted(now["categories"].keys()|prev["categories"].keys())} if compare else {},
                discretionary_delta=now["need"].get("discretionary",0)-prev["need"].get("discretionary",0) if compare else None,
                weekly=savings, positive_weeks=sum(w["savings"]>0 for w in savings),
                funding_weeks=sum(w["funding_increases"]>0 for w in savings),
                recurring=streams, recurring_share=ratio(burden,now["gross"]),
                basis="Posted purchases only. Gross excludes transfers and refunds. Net savings and budgets include refunds. Funding increases are recorded goal edits. Unknown labels stay unknown.")
