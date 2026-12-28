"""Synthetic P07 regression and timing harness. No provider or network."""

from datetime import date, datetime, timezone
from statistics import median
from time import perf_counter
from uuid import UUID
import tracemalloc
from concurrent.futures import ThreadPoolExecutor
from app.planning.model import Goal, Source, Plan
from app.planning.engine import compare, project, schedule


def bench():
    goals = tuple(
        Goal(
            id=UUID(int=i),
            name=f"Goal {i}",
            target=100000,
            deadline=date(2025, 5, 30),
            planned=10000,
            priority=i + 1,
            frequency="weekly",
        )
        for i in range(4)
    )
    source = Source(
        account=UUID(int=9),
        day=date(2024, 1, 31),
        known=datetime(2024, 1, 31, tzinfo=timezone.utc),
        currency="INR",
        zone="UTC",
        scale=2,
        ledger=1,
        twin=1,
        generation=0,
        opening=120000,
        reserved=10000,
        goals=goals,
        dues=(),
        history=tuple(
            (100000 if i % 30 == 0 else 0, 4000 + i % 300) for i in range(180)
        ),
        model="synthetic",
    )
    branches = [
        dict(
            name=f"Purchase {n}",
            events=[dict(kind="purchase", amount=n, start="2024-02-01")],
        )
        for n in (5000, 15000, 30000)
    ]

    def run(samples=0, k=3):
        return Plan(
            assumptions=dict(surplus=50000, essential=90000),
            alternatives=branches[:k],
            samples=samples,
        )

    p = run(512)
    setup = schedule(source, p, p.alternatives[0])
    reference = compare(source, p)
    assert (
        reference[-1].cash_delta == -30000
        and reference[-1].risk.paired == (-30000,) * 3
    )
    assert reference == compare(source, p)
    for n in [64, 128, 256, 512]:
        risk = compare(source, run(n, 1))[1].risk
        print(n, risk.shortfall, risk.half_change)
    for label, fn in [
        ("allocation + daily close", lambda: project(source, p, setup, "test")),
        ("deterministic pair", lambda: compare(source, run(0, 1))),
        ("deterministic four", lambda: compare(source, run())),
        ("sampled four", lambda: compare(source, p)),
    ]:
        times = []
        for _ in range(21):
            t = perf_counter()
            fn()
            times.append(1000 * (perf_counter() - t))
        print(label, round(median(times), 3), "ms median")
    tracemalloc.start()
    compare(source, p)
    print("peak Python KiB", tracemalloc.get_traced_memory()[1] / 1024)
    tracemalloc.stop()
    t = perf_counter()
    with ThreadPoolExecutor(4) as pool:
        assert all(
            x == reference for x in pool.map(lambda _: compare(source, p), range(8))
        )
    print("8 runs / 4 threads ms", round(1000 * (perf_counter() - t), 2))


if __name__ == "__main__":
    bench()
