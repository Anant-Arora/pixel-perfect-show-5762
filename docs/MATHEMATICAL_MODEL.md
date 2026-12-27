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
