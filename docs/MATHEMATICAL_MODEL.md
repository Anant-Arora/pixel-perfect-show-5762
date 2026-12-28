# P05 financial equations · twin/1.0

Compute one currency at a time. Use integer minor units. Store ratios as integer numerator and denominator, and round only when displaying them. A missing input, non-positive denominator or insufficient observation window yields a reason for unavailability.

## Balance and wealth

At a fixed information cutoff, the opening balance O is the previous close or a dated start-of-day observation. For each account, B = O + credits − debits. If O is unknown, B remains unknown. A user-entered opening reset overrides the previous close and reports a discrepancy on mismatch. A sum containing an unknown amount is unknown. Incomplete coverage makes a computed balance provisional.

Registered assets A include each active ledger account once and the latest active manual holdings. Outstanding debt D sums dated liability observations. A user must confirm the inventory before the engine returns net worth W = A − D. An empty confirmed debt inventory is zero. A missing liability valuation stays unknown. Liquidity L = active bank balances + manual cash − earmarked reserves. Reserves are allocations inside existing funds. Investments and fixed deposits are excluded from L. Compare last and first closes using ΔW = ΔA − ΔD and ΔL = Δliquid − Δreserves.

A transfer of 200 between owned accounts changes their cash by −200 and +200. Consolidated wealth is unchanged. The reported external flow subtracts internal movements from posted net. A non-offset internal total triggers a warning. Unresolved transfers remain separate from eligible income and spending.

## Consumption and financing

Use P03 subcategories Principal, Interest, Debt service, Asset purchase, Loan proceeds and Asset sale. Principal, asset purchases and Savings and investments debits move cash without increasing consumption. Interest remains an expense. Loan proceeds and sale receipts do not increase eligible income. Signed refunds and reversals reduce gross consumption. Financing and valuation are separate events. Record the new outstanding debt or asset value explicitly. A principal debit alone cannot establish an outstanding balance.

For example, paying 200 principal plus 50 interest reduces cash by 250. If the new liability observation is 200 lower, wealth falls by 50 before other movements. Never count the payment as a second automatic debt adjustment.

## Descriptive indicators

Use complete declared import spans without rejected rows or balance warnings. A statement declaration cannot prove that a bank provided every transaction. All dates in the selected range are inclusive. Spending and income are recorded activity. An empty uncovered day has no observed entries and does not establish actual zero consumption.

| Measure | Numerator / denominator |
|---|---|
| Savings rate | Eligible income less adjusted consumption / eligible income |
| Essential share | Gross essential debits / gross consumption debits |
| Debt servicing | Tagged principal, debt service and interest / eligible income |
| Fixed commitment and recurring burdens | All confirmed dues or repeating confirmed dues respectively / eligible income |
| Income concentration | Largest identified payer receipts / eligible income. Abstain for unknown payers |
| Liquidity coverage | Ending available funds / period consumption |
| Emergency months | Ending available funds × observed days / (30 × gross essential spending) |
| Runway days | Ending available funds × observed days / consumption, assuming zero further income |
| Net worth growth | Change in wealth / first close |
| Cash flow stability | Nonnegative seven-day external flow blocks / complete seven-day blocks, from the start of the period |
| Income, expense and cash flow variation | Sum of absolute deviations from the daily mean / sum of absolute daily observations |

Use at least four full weeks for stability and 30 days for variation, runway and emergency coverage. Treat Groceries, Rent, Utilities, Healthcare, Education and explicit Essential tags as the initial essential set. These are transparent conventions. No clinical or financial health score is inferred. A 90-day stale flag is a review cue. Values are carried forward without price estimates. Scheduled dues use calendar-month clamping, keeping the original day for later months. The separate 30-day dues-only illustration subtracts entered commitments from L. It never changes the ledger.

## P07 · Daily decision equations

Let C be recorded account cash, Eᵢ the earmark for each active goal and F = C − ΣEᵢ unearmarked cash. The opening day participates in the minimum. On day t update

- Cₜ = Cₜ₋₁ + baseline receipts + signed income changes − variable spending − confirmed payments − signed expense changes.
- F* = Cₜ − ΣEᵢ,ₜ₋₁. Capacity K = min(remaining monthly cap, max(0, F* − protected floor)).
- Eᵢ,ₜ = Eᵢ,ₜ₋₁ + xᵢ and Fₜ = F* − Σxᵢ. Therefore Fₜ + ΣEᵢ,ₜ = Cₜ. Earmarking never creates an external cash flow.

Monthly income falls on the specified day clamped to month end. Essentials use the monthly amount times (1 + annual basis points × elapsed days / 3,650,000), rounded half up, divided by days in the month with the remainder on earliest days. This is a daily approximation under simple inflation. Sensitivity applies to positive variable expense only, with symmetric rounding to the nearest minor unit. A 30-day reserve coverage approximation divides the lesser of the protected floor and nonnegative ending F by assumed monthly essentials and multiplies by 30. Zero essentials yield unknown coverage. Runway counts projected days before the first F < 0, capped at the horizon. Recovery is max(0, floor − min F).

### Allocation

Weekly or monthly slots begin tomorrow and include the deadline. Month ends clamp without drift. Required level payment is ceil(remaining target / remaining slots), undefined after expiry unless already funded. Payments stop at target or deadline. A projected completion is the earliest reached under the selected policy and horizon. An unreached target beyond the window is censored.

For each due goal let Lᵢ and Uᵢ be minimum and requested payment clipped at its remaining target. Validate minimum ≤ requested ≤ maximum. If ΣLᵢ > K report the deficit and make no allocations on this infeasible date. Otherwise reserve all minima, then lexicographically maximize xᵢ in order of priority, deadline and stable ID with Lᵢ ≤ xᵢ ≤ Uᵢ and Σxᵢ ≤ K. At each step take the largest amount leaving all later minima feasible. Increasing it further would exceed its bound or the shared cap, proving optimality for this daily objective. No numerical solver is needed. This is a myopic baseline and can sacrifice later deadlines. The cap resets each calendar month including a full initial cap for a partial month.

### Uncertainty

For N paired draws, estimate each conditional frequency as Σ1(event on block j) / N. Compute paired cash effects inside the same historical window before summarising. Use sorted observations at index round-half-up((N−1)q) for q in {0.1, 0.5, 0.9}. Shortfall tests min F < 0, depletion tests min F ≤ 0 and budget overrun tests cumulative net spending above the selected full-run budget. Goal success measures earmarking by the earlier of deadline and horizon. A negative F represents an unresolved financing requirement, even if the earmark target has been reached.
