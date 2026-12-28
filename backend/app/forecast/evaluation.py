"""Frozen P06 protocol. Only offline code imports sklearn or fits estimators."""

from collections import defaultdict
from time import perf_counter
import pickle
import json
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor as Boost
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from .features import vector, SCHEMA
from .paths import Q, TARGETS, blocks, totals, events
from .synthetic import PROFILES, generate

VERSION = "synthetic-v1"
SEEDS = (17, 29, 53)


def sample(s, t, h):
    hist = s.at(t)
    if len(hist.flows) < 90 or not s.observed[t : t + h].all():
        return None
    a = hist.targets()
    y = s.flows[t : t + h]
    x = vector(hist)
    naive = np.resize(a[-7:], (h, 3)).sum(0)
    rolling = blocks(hist, h)
    path = totals(rolling).sum(1)
    scale = np.mean(abs(a[7:] - a[:-7]), axis=0) * h
    return dict(
        x=x,
        y=totals(y[None]).sum(1)[0],
        seasonal=naive,
        median=np.median(path[-60:], axis=0),
        ew=np.average(a, axis=0, weights=0.96 ** np.arange(len(a))[::-1]) * h,
        joint=np.quantile(path, Q, axis=0).T,
        scale=scale,
        history=hist,
        actual=y,
    )


def population(group, start, stop, step, h, users):
    rows = []
    for seed in SEEDS:
        for p in PROFILES:
            for user in range(users):
                key = group + 100 * seed + user
                s = generate(key, p)
                for t in range(start, stop, step):
                    row = sample(s, t, h)
                    if row:
                        rows.append(dict(row, id=f"{p}-{key}", cohort=p, t=t))
    return rows


def score(y, q, scale):
    err = y[:, None] - q
    ae = abs(err[:, 2])
    m = scale > 0
    r = dict(
        n=len(y),
        mae=ae.mean(),
        rmse=np.sqrt(np.mean(ae**2)),
        mase=(ae[m] / scale[m]).mean() if m.any() else None,
        pinball=np.maximum(Q * err, (Q - 1) * err).mean(),
    )
    for i, level in [(1, 80), (0, 95)]:
        lo, hi = q[:, i], q[:, -1 - i]
        r[f"coverage{level}"] = np.mean((lo <= y) & (y <= hi))
        r[f"width{level}"] = np.mean(hi - lo)
        r[f"interval{level}"] = np.mean(
            hi
            - lo
            + 2 / (1 - level / 100) * (np.maximum(0, lo - y) + np.maximum(0, y - hi))
        )
    return r


def reliability(prob, labels):
    bins = []
    for b in range(10):
        m = np.minimum(9, (prob * 10).astype(int)) == b
        if m.any():
            bins.append([int(m.sum()), prob[m].mean(), labels[m].mean()])
    return dict(
        brier=np.mean((prob - labels) ** 2),
        ece=sum(n * abs(a - b) for n, a, b in bins) / len(prob),
        bins=bins,
    )


def risk(rows, h):
    pairs = defaultdict(list)
    for row in rows:
        hist = row["history"]
        z = hist.targets()[:, 1]
        args = (
            600000,
            float(z.mean() * h),
            float(hist.flows[:, 1].mean() * h),
            float(np.quantile(z, 0.95)),
            h,
        )
        observed = events(row["actual"][None], *args)
        for k, v in events(blocks(hist, h), *args).items():
            pairs[k].append([v.mean(), observed[k][0]])
    return {k: reliability(*np.array(v).T) for k, v in pairs.items()}


def fit_predict(train, val, future, j):
    def xy(rows):
        return np.array([r["x"] for r in rows]), np.array([r["y"][j] for r in rows])

    x, y = xy(train)
    xv, yv = xy(val)
    xf, _ = xy(future)
    models = {}
    timings = {}
    for name in ("ridge", "boost", "quantile", "no_calendar"):
        start = perf_counter()
        cut = 8 if name == "no_calendar" else 0

        def model(param, q):
            if name in ("ridge", "no_calendar"):
                return make_pipeline(StandardScaler(), Ridge(alpha=param))
            return Boost(
                loss="quantile" if name == "quantile" else "squared_error",
                quantile=q if name == "quantile" else None,
                max_iter=45,
                max_leaf_nodes=param,
                random_state=17,
                early_stopping=False,
            )

        def loss(param):
            e = yv - model(param, 0.5).fit(x[:, cut:], y).predict(xv[:, cut:])
            return np.mean(abs(e))

        best = min([1, 100] if name in ("ridge", "no_calendar") else [7, 15], key=loss)
        fitted = [
            model(best, q).fit(np.vstack([x, xv])[:, cut:], np.r_[y, yv])
            for q in (Q if name == "quantile" else [0.5])
        ]
        duration = perf_counter() - start
        start = perf_counter()
        models[name] = np.sort(
            np.column_stack([m.predict(xf[:, cut:]) for m in fitted]), axis=1
        )
        timings[name] = dict(
            train_s=duration,
            infer_ms=(perf_counter() - start) * 1000 / len(xf),
            bytes=len(pickle.dumps(fitted)),
            parameter=best,
        )
        if name == "ridge":
            scaler, ridge = fitted[0].steps[0][1], fitted[0].steps[1][1]
            weights = ridge.coef_ / scaler.scale_
            intercept = float(ridge.intercept_ - scaler.mean_ @ weights)
            assert np.allclose(xf @ weights + intercept, models[name][:, 0])
            timings[name]["linear"] = [intercept, *weights.tolist()]
    return models, timings


def loss_vector(y, q):
    e = y[:, None] - q
    return np.maximum(e * Q, e * (Q - 1)).mean(1)


def experiment(h):
    train = population(0, 90, 301, 14, h, 3)
    val = population(0, 335, 371, 35, h, 3)
    cal = population(10000, 401, 436, 31, h, 4)
    test = population(20000, 470, 571, 32, h, 6)
    rows = cal + test
    n = len(cal)
    groups = np.array([r["cohort"] for r in test])
    ids = np.array([r["id"] for r in test])
    res = dict(
        sizes=list(map(len, [train, val, cal, test])),
        users=len(set(ids)),
        risk=risk(test, h),
        targets={},
    )
    for j, target in enumerate(TARGETS):
        y = np.array([r["y"][j] for r in rows])
        scale = np.array([r["scale"][j] for r in test])
        pred, timing = fit_predict(train, val, rows, j)
        for k in ("seasonal", "median", "ew"):
            pred[k] = np.array([r[k][j] for r in rows])[:, None]
        report = {}
        residuals = {}
        for k, v in pred.items():
            offset = np.quantile(y[:n, None] - v[:n], Q, axis=0)
            offset = offset[:, 0] if v.shape[1] == 1 else offset.diagonal()
            residuals[k] = offset.tolist()
            pred[k] = np.sort(v[n:] + offset, axis=1)
        pred["joint"] = np.array([r["joint"][j] for r in test])
        truth = y[n:]
        ref = loss_vector(truth, pred["seasonal"])
        for k, q in pred.items():
            delta = loss_vector(truth, q) - ref
            means = [delta[ids == i].mean() for i in sorted(set(ids))]
            ci = np.random.default_rng(73).choice(means, (1000, len(means))).mean(1)
            result = score(truth, q, scale)
            result["delta95"] = np.quantile(ci, [0.025, 0.975]).tolist()
            result["eligible"] = bool(
                result["n"] >= 300
                and result["pinball"] < ref.mean()
                and 0.75 <= result["coverage80"] <= 0.85
                and k != "seasonal"
            )
            result["cohorts"] = {
                p: score(truth[groups == p], q[groups == p], scale[groups == p])
                for p in sorted(set(groups))
            }
            report[k] = result
        res["targets"][target] = dict(scores=report, timing=timing, offsets=residuals)
    return res


if __name__ == "__main__":
    start = perf_counter()
    result = {str(h): experiment(h) for h in (7, 30)}
    print(
        json.dumps(
            dict(
                dataset=VERSION,
                schema=SCHEMA,
                seconds=perf_counter() - start,
                runs=result,
            ),
            allow_nan=False,
        )
    )
