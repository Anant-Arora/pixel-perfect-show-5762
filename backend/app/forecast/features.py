"""All slices end at the observation close. Missing days break the usable suffix."""

from dataclasses import dataclass
from datetime import date, timedelta
import numpy as np

ONE = timedelta(days=1)
WINDOWS = (7, 14, 30, 60, 90)
SCHEMA = "daily-v1"


@dataclass
class Series:
    start: date
    # Income followed by mutually exclusive spending categories in integer minor units.
    flows: np.ndarray
    categories: tuple[str, ...]
    observed: np.ndarray
    count: np.ndarray

    def at(self, end: int):
        missing = np.flatnonzero(~self.observed[:end])
        i = max(0, end - 180, int(missing[-1] + 1) if missing.size else 0)
        return Series(
            self.start + i * ONE,
            self.flows[i:end],
            self.categories,
            self.observed[i:end],
            self.count[i:end],
        )

    def targets(self):
        income = self.flows[:, 0]
        spend = self.flows[:, 1:].sum(axis=1)
        return np.column_stack((income, spend, income - spend))


def features(s):
    n = len(s.flows)
    if not n or not s.observed.all():
        raise ValueError("Coverage required")
    calendar = [s.start + i * ONE for i in range(n)]
    out = {
        "days": n,
        "frequency": float(s.count.mean()),
        "weekday": calendar[-1].weekday(),
        "day": calendar[-1].day,
        "month_end": int((calendar[-1] + ONE).day == 1),
    }
    y = s.targets()
    inc = np.flatnonzero(y[:, 0] > 0)
    out["days_since_income"] = n - 1 - int(inc[-1]) if inc.size else -1
    if inc.size > 1:
        out["income_gap"] = float(np.median(np.diff(inc)))
        out["income_gap_sd"] = float(np.std(np.diff(inc)))
    for j, name in enumerate(("income", "spend", "net")):
        a = y[:, j]
        out[name + "_lag1"] = int(a[-1])
        for w in WINDOWS:
            if n < w:
                continue
            v = a[-w:]
            prefix = f"{name}_{w}_"
            med = np.median(v)
            out.update(
                {
                    prefix + k: float(x)
                    for k, x in dict(
                        mean=v.mean(),
                        median=med,
                        mad=np.median(abs(v - med)),
                        sd=v.std(),
                        lag=v[0],
                        ew=np.average(v, weights=0.92 ** np.arange(w)[::-1]),
                    ).items()
                }
            )
    for label, flag in (("weekend", True), ("weekday", False)):
        vals = [x for x, d in zip(y[:, 1], calendar) if (d.weekday() >= 5) == flag]
        if vals:
            out[label + "_pace"] = float(np.mean(vals))
    if n >= 60:
        out["trend"] = float(y[-30:, 1].mean() - y[-60:-30, 1].mean())
    return out


def patterns(s, merchants, values, scale):
    """Descriptive last 30 days against preceding 30. No narrative leaves this function."""
    y = s.targets()
    a, b = y[-60:-30], y[-30:]
    totals = merchants.values()
    weight = sum(totals)
    x = {
        "merchant_hhi": sum((m / weight) ** 2 for m in totals) if weight else None,
        "top_frequency": max((len(v) for v in values.values()), default=0),
        "small_total": sum(
            v for vs in values.values() for v in vs if v <= 100 * 10**scale
        ),
        "velocity_change": int(b[:, 1].sum() - a[:, 1].sum()),
        "net_change": int(b[:, 2].sum() - a[:, 2].sum()),
        "income_change": int(b[:, 0].sum() - a[:, 0].sum()),
    }
    amounts = [v for vs in values.values() for v in vs]
    if amounts:
        x["median_purchase"], x["p90_purchase"] = map(
            float, np.quantile(amounts, [0.5, 0.9])
        )
    if min(a[:, 0].sum(), b[:, 0].sum()) > 0:
        x["spend_income_change"] = float(
            b[:, 1].sum() / b[:, 0].sum() - a[:, 1].sum() / a[:, 0].sum()
        )
    med = np.median(a[:, 1])
    x["high_days"] = int(
        sum(b[:, 1] > med + 3.5 * max(1, 1.4826 * np.median(abs(a[:, 1] - med))))
    )
    for i, k in enumerate(s.categories, 1):
        old, recent = (int(z.sum()) for z in (s.flows[-60:-30, i], s.flows[-30:, i]))
        x["change/" + k] = recent - old
        if b[:, 1].sum() > 0:
            x["share/" + k] = recent / float(b[:, 1].sum())
    x["discretionary_change"] = sum(
        x.get("change/" + k, 0)
        for k in ("Entertainment", "Shopping", "Food and dining", "Subscriptions")
    )
    return x


def vector(hist):
    drivers = features(hist)
    x = [
        drivers.get(k, -1)
        for k in (
            "days_since_income",
            "income_gap",
            "income_gap_sd",
            "day",
            "weekday",
            "frequency",
            "trend",
            "weekend_pace",
        )
    ]
    x.extend(
        v
        for k, v in drivers.items()
        if k.startswith(("income_", "spend_", "net_"))
        and k not in ("income_gap", "income_gap_sd")
    )
    return np.array(x)
