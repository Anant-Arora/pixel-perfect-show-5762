"""Causal, aggregate-only departure-from-history audit."""
from collections import defaultdict, deque
from statistics import median
import math
import pandas as pd


def observations(frame):
    history = defaultdict(lambda: deque(maxlen=60))
    for day, group in frame.groupby(pd.to_datetime(frame.txn_date).dt.date, sort=True):
        pending = []
        for idx, row in group.iterrows():
            if str(row.direction).lower() != "debit":
                continue
            try:
                amount = float(row.amount)
            except (ValueError, TypeError):
                continue
            if not math.isfinite(amount) or amount <= 0:
                continue
            key = str(row.get("category", "other")).casefold()
            prior = history[key]
            pending.append((key, amount))
            if len(prior) < 8:
                yield idx, None
                continue
            center = median(prior)
            scale = max(1.4826 * median(abs(v-center) for v in prior), center*.10, .01)
            z = (amount-center)/scale
            yield idx, dict(z=z, ratio=amount/center, count=len(prior),
                            excess=max(0, amount-(center+3.5*scale)))
        for key, amount in pending:
            history[key].append(amount)


def audit_debits(frame):
    scored = [row for _,row in observations(frame)]
    eligible = [r for r in scored if r is not None]
    return dict(version="mad-v1", evaluated=len(eligible), insufficient_history=len(scored)-len(eligible),
                above_robust_band=sum(r["z"]>3.5 for r in eligible),
                above_twice_median=sum(r["ratio"]>2 for r in eligible))
