"""Only aggregate operational counters persist in process. Outcomes supplied on replay."""

from collections import Counter
from threading import Lock
from dataclasses import dataclass


@dataclass(frozen=True)
class Limits:
    minimum: int = 30
    missing: float = 0.10
    drift: float = 1.5
    coverage: float = 0.75
    fallback: float = 0.25
    latency_ms: int = 500


class Monitor:
    def __init__(self, limits=Limits()):
        self.count = Counter()
        self.lock = Lock()
        self.limits = limits

    def observe(self, ms, missing=0, drift=0, fallback=False, failure=False):
        with self.lock:
            self.count.update(
                calls=1,
                ms=ms,
                slow=int(ms > self.limits.latency_ms),
                missing=missing,
                shift=int(abs(drift) > self.limits.drift),
                fallback=int(fallback),
                failure=int(failure),
            )

    def outcome(self, actual, band):
        with self.lock:
            self.count.update(
                scored=1,
                absolute_error=abs(actual - band.median),
                covered=int(band.low <= actual <= band.high),
            )

    def alerts(self):
        with self.lock:
            c = self.count.copy()
        warnings = []
        if c["failure"]:
            warnings.append("failure")
        if c["calls"] >= self.limits.minimum:
            for k in ("missing", "fallback", "shift", "slow"):
                if c[k] / c["calls"] > getattr(self.limits, k, 0.10):
                    warnings.append(k)
        if (
            c["scored"] >= self.limits.minimum
            and c["covered"] / c["scored"] < self.limits.coverage
        ):
            warnings.append("coverage")
        return warnings


monitor = Monitor()
