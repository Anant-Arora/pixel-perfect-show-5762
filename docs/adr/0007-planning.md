# P07 · Keep planning separate from posted activity

Use a pure integer projection and a bounded, revisioned account document in the existing backend. Goals share one liquidity constraint, so committing them together avoids two independent updates earmarking the same balance. The cost is account-level write contention and rewriting a bounded document. If collaboration or retention requirements grow, migrate under the same lock to normalized immutable revisions.

The current objective admits an exact priority pass. An LP solver adds no benefit for this objective. Cross-date optimality requires a different objective and experiments. Python integer arithmetic keeps minor units exact. Reuse distinct P06 block evaluations within each request rather than sharing financial caches. The bounded measurements in the simulation report do not justify a separate worker yet. Retain frozen inputs and keep p07.1 executable when introducing another version.
