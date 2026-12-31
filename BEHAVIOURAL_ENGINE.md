# P08 · Spending and habits

The authenticated Reflection workspace operates on one selected ledger account. The bank posting date and account zone anchor the current day. All currency values use account minor units. The API reads the P03 ledger and P05 account snapshot and checks ledger, twin and P07 plan versions. A changed revision requires a refresh. Historical comparisons use today's corrected ledger, not an archival as-known estimate.

## Measures

The current 28 local dates and preceding 28 contain the same weekday mix. Gross purchase measures exclude transfers, internal movements, income, reversals and refunds. Net savings and monthly budget consumption follow P03 totals. Coverage counts the union of declared, clean import spans. A zero count in a partial period is not proof of inactivity. Growth, category deltas and daily rates require full relevant coverage. Growth is unavailable with a zero denominator.

- Frequency is count divided by days. Mean ticket is gross divided by count. Concentration is the largest merchant or category total divided by gross. Daily variability uses the lower median absolute deviation including zero days.
- Compare weekend and weekday means, days 1–15 and later, and recorded income dates. Income is only a payday proxy. Never reconstruct transaction times.
- Repeated small spending sums purchases at or below the chosen limit for known merchants appearing at least twice under that limit. P03 recurrence checks 90 days for three or more aligned payments. The 28-day burden uses purchase amounts at those candidate merchants. Mixed purchases can overstate subscriptions.
- Discretionary, planned and unplanned totals only use explicit labels. Unknown amounts stay visible. Review discretionary changes alongside unknown coverage. Lifestyle or intention cannot be established by spending growth.
- For eight trailing seven-day windows, count positive net savings and increases between consecutive recorded goal edits. Edits may include corrections. P07 retains at most 128 edits. No inference of missed contributions from silence.

## Experiments

A user explicitly enrols for 1–90 dates. Compare elapsed days with the same number immediately before enrolment. Suppress uncovered values and incomplete labels for label-based measures. Goals use changes from the last recorded pre-window funding level. Pause suspends computation. Resume recalculates the original window, including paused dates. Cancellation keeps the configuration until deleted. End-date summaries remain descriptive and can change after ledger corrections.

See [policy](NUDGE_POLICY.md), [consent](CONSENT_MODEL.md), [API](docs/behaviour-api.md) and [evaluation](BEHAVIOURAL_EVALUATION.md).
