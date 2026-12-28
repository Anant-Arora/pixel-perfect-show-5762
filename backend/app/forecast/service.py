"""Inference only. Never fit a model or retain user records during a request."""

from calendar import monthrange
from datetime import datetime, timezone
import numpy as np
from .features import ONE, features, vector
from .paths import Q, TARGETS, blocks, totals, events
from .contracts import Band, Step, Forecast
from .dataset import panel
from .registry import load


def estimate(hist, h, records, scheduled):
    x = vector(hist)
    paths = blocks(hist, h)
    y = totals(paths).sum(axis=1)
    seasonal = np.resize(hist.targets()[-7:], (h, 3)).sum(0)
    bands = {}
    for j, key in enumerate(TARGETS):
        rec = records[key]
        name = rec["name"]
        if name == "joint":
            q = np.quantile(y[:, j], Q)
            raw = q[2]
        else:
            raw = (
                np.median(y[-60:, j])
                if name == "median"
                else np.dot(np.r_[1, x], rec["linear"])
            )
            q = np.sort(raw + np.array(rec["offset"]))
        extra = (0, scheduled, -scheduled)[j]
        if key == "income":
            q = np.maximum(q, 0)
        vals = [int(round(z)) + extra for z in q]
        bands[key] = Band(
            floor=vals[0],
            low=vals[1],
            median=vals[2],
            high=vals[3],
            ceiling=vals[4],
            coverage=rec["coverage"],
            method=name,
            seasonal=int(seasonal[j]) + extra,
            raw=raw,
            adjustment=vals[2] - raw,
        )
    return bands


def shifted(b, amount):
    return b.model_copy(
        update={
            k: getattr(b, k) + amount
            for k in ("floor", "low", "median", "high", "ceiling", "seasonal", "raw")
        }
    )


def predict(state, aid, h, budget, single):
    hist, stats, dues, issue = panel(state, h, single)
    n = len(hist.flows) if hist else 0
    last = state.history[-1]
    r = Forecast(
        owner=state.owner,
        account=aid,
        currency=state.currency,
        scale=state.scale,
        known=state.known,
        calculated=datetime.now(timezone.utc),
        revision=state.revision,
        ledger_revision=state.ledger_revisions[aid],
        horizon=h,
        start=hist.start if n else None,
        end=state.ends,
        days=n,
        status="insufficient",
        reasons=[],
        budget=budget,
        confirmed=int(dues.sum()) if single else 0,
    )
    if issue or n < 90 or hist.count.sum() < 24:
        r.reasons.append(
            issue
            or "Need 90 consecutive declared days and 24 postings. Missing days are unknown."
        )
        return r
    if not any(p.entity == aid and p.kind == "account" for p in state.positions):
        r.reasons.append("Inactive account.")
        return r
    if (
        state.currency != "INR"
        or np.abs(hist.flows.astype(float)).sum() + r.confirmed > 2**52
    ):
        r.reasons.append("Calibration requires supported INR amounts.")
        return r
    if np.count_nonzero(hist.flows[:, 0]) < 2 or not np.any(hist.flows[:, 1:] > 0):
        r.reasons.append("Need repeat income observations and spending.")
        return r
    try:
        records = load()[str(h)]
    except (ValueError, OSError, KeyError, TypeError):
        r.status = "unreliable"
        r.reasons.append("Forecast release could not be verified.")
        return r
    x = features(hist)
    r.evidence = {**stats, **x}
    r.observed_spend = sum(d.spending for d in state.history[-h:])
    if (
        state.quality["duplicate_candidates"]
        or "Statement balance mismatch" in state.quality["reasons"]
    ):
        r.status = "unreliable"
        r.reasons.append("Review statement discrepancies first.")
        return r
    drift = x["trend"] / max(1, x["spend_60_sd"])
    if abs(drift) > 1.5 and abs(x["trend"]) > 0.25 * max(1, abs(x["spend_60_mean"])):
        r.status = "unreliable"
        r.reasons.append("Recent spending shifted sharply. Wait for more history.")
        return r
    r.status = "available" if h == 30 else "baseline"
    r.bands = estimate(hist, h, records, r.confirmed)
    close = last.closing
    if (
        state.quality["anchor_gaps"]
        or state.quality["missing"]
        or "Balance reset differs from replay" in state.quality["reasons"]
    ):
        close = None
    liquidity = (
        last.liquidity
        if single and close is not None and not state.quality["stale"]
        else None
    )
    for k, v in [("balance", close), ("liquidity", liquidity)]:
        if v is None or abs(v) > 2**52:
            r.reasons.append("No verified " + k + " anchor for this scope.")
            continue
        r.bands[k] = shifted(r.bands["net"], v)
    # Empirical scenarios are separate from calibrated marginal quantiles.
    paths = blocks(hist, h)
    r.samples = len(paths)
    y = totals(paths)
    y[:, :, 1] += dues
    y[:, :, 2] -= dues
    r.expected = dict(zip(TARGETS, y.sum(1).mean(0)))
    r.categories = dict(zip(hist.categories, paths[:, :, 1:].sum(1).mean(0)))
    r.categories["Confirmed commitments"] = r.confirmed
    if "balance" in r.bands:
        end = close + y[:, :, 2].cumsum(1)
        r.expected["balance"] = float(end[:, -1].mean())
    if "liquidity" in r.bands:
        r.expected["liquidity"] = liquidity + r.expected["net"]
    for i in range(h):
        vals = [None] * 3
        if "balance" in r.bands:
            vals = [
                round(end[:, i].mean()),
                *map(round, np.quantile(end[:, i], [0.1, 0.9])),
            ]
        r.trajectory.append(
            Step(
                day=state.ends + ONE * (i + 1),
                due=int(dues[i]),
                mean_close=vals[0],
                low=vals[1],
                high=vals[2],
            )
        )
    left = monthrange(state.ends.year, state.ends.month)[1] - state.ends.day
    used = sum(d.spending for d in state.history[-state.ends.day :])
    if budget:
        r.evidence["budget_used"] = used / budget
    risk_paths = np.concatenate(
        [paths, np.broadcast_to(dues, (len(paths), h))[:, :, None]], axis=2
    )
    flags = events(
        risk_paths,
        liquidity or 0,
        (budget or 0) - used,
        h * hist.flows[:, 1].mean(),
        np.quantile(hist.targets()[:, 1], 0.95),
        left,
    )
    if "liquidity" not in r.bands:
        del flags["negative"], flags["before_income"]
    if not budget or not 0 < left <= h:
        del flags["budget"]
    r.risks = {k: float(v.mean()) for k, v in flags.items()}
    if (
        n < 150
        or x.get("income_gap_sd", 0) > 10
        or r.bands["spend"].high - r.bands["spend"].low
        > 2 * max(1, r.expected["spend"])
    ):
        r.status = "limited"
        r.reasons.append("Short history, irregular income or wide interval.")
    r.reasons.append(
        "Synthetic calibration only. Historical scenario frequencies may be poorly calibrated."
    )
    return r
