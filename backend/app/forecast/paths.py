"""Historical block distribution. Quantiles follow aggregation on each complete path."""

import numpy as np

Q = np.array([0.025, 0.10, 0.50, 0.90, 0.975])
TARGETS = ("income", "spend", "net")


def blocks(s, h):
    if not s.observed.all() or len(s.flows) < h:
        raise ValueError("incomplete block")
    return np.lib.stride_tricks.sliding_window_view(s.flows, h, axis=0).transpose(
        0, 2, 1
    )


def totals(paths):
    income = paths[:, :, 0]
    spend = paths[:, :, 1:].sum(axis=2)
    return np.stack((income, spend, income - spend), axis=-1)


def events(paths, opening, limit, category_limit, shock, days):
    y = totals(paths)
    liquidity = opening + y[:, :, 2].cumsum(axis=1)
    before = (y[:, :, 0] > 0).cumsum(axis=1) == 0
    return {
        "negative": liquidity[:, -1] < 0,
        "deficit": y[:, :, 2].sum(axis=1) < 0,
        "before_income": ((liquidity < 0) & before).any(axis=1),
        "budget": y[:, :days, 1].sum(axis=1) > limit,
        "category": paths[:, :, 1].sum(axis=1) > category_limit,
        "pressure": (y[:, :, 1] > shock).any(axis=1),
    }
