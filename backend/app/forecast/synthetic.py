"""Synthetic only. Profile, user and population seeds never depend on model output."""

from dataclasses import dataclass
from datetime import date, timedelta
import numpy as np
from .features import Series

PROFILES = (
    "salary",
    "student",
    "freelance",
    "irregular",
    "obligations",
    "seasonal",
    "sparse",
    "shift",
)
CATS = (
    "Groceries",
    "Transport",
    "Rent",
    "Utilities",
    "Subscriptions",
    "Shopping",
    "Refunds",
)


@dataclass(frozen=True)
class Config:
    days: int = 600
    shock: float = 0.024
    noise: float = 0.55
    gaps: bool = True


def generate(seed, profile, cfg=Config()):
    r = np.random.default_rng([seed, PROFILES.index(profile)])
    start = date(2024, 1, 1)
    flows = np.zeros((cfg.days, 8), dtype=np.int64)
    pay = int(r.integers(1, 23))
    size = r.uniform(0.5, 1.8) * (0.32 if profile == "student" else 1)
    for i, row in enumerate(flows):
        d = start + timedelta(days=i)
        if profile in ("freelance", "irregular"):
            if r.random() < (0.12 if profile == "freelance" else 0.055):
                row[0] = r.integers(300000, 2400000)
        elif d.day == pay:
            flows[min(i + int(r.choice([0, 0, 0, 1, 3])), cfg.days - 1), 0] = int(
                r.normal(4800000, 230000)
            )
        if d.day == 5:
            row[3] = 1550000 if profile == "obligations" else 840000
        if d.day == 12:
            row[4] = r.integers(68000, 220000)
        if d.day == 20:
            row[5] = 49900
        if r.random() < 0.52:
            row[1] = r.lognormal(10.5, cfg.noise)
        if d.weekday() < 5 and r.random() < 0.74:
            row[2] = r.integers(4000, 26000)
        if r.random() < (0.23 if d.weekday() > 4 else 0.1):
            row[6] = r.lognormal(11.4, cfg.noise)
        if r.random() < cfg.shock:
            row[6] += r.integers(120000, 1200000)
        if r.random() < 0.04:
            row[7] = -r.integers(2000, 42000)
        if profile == "seasonal":
            row[1:] = row[1:] * (1 + 0.45 * np.cos(i * 2 * np.pi / 365))
        if profile == "shift" and i >= 450:
            row[[1, 2, 6]] = row[[1, 2, 6]] * 1.85
        if profile == "sparse" and r.random() < 0.86:
            row[:] = 0
    seen = np.ones(cfg.days, dtype=bool)
    if cfg.gaps and profile == "sparse":
        seen[::45] = False
    flows = np.rint(flows * size).astype(np.int64)
    return Series(start, flows, CATS, seen, np.count_nonzero(flows, axis=1))
