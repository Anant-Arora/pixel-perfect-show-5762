# Scenario library · p07.1

These examples are synthetic. All API amounts use the chosen account's minor unit. Enter major units in the dashboard.

| Decision | Inputs | Comparison |
|---|---|---|
| Buy or defer | Add a purchase tomorrow. Duplicate, move it to payday. | Compare the minimum available amount even when both closes match. |
| Rent and subscriptions | Monthly rent increase plus a new subscription. Use cancel for a known charge already in baseline spending. | Inspect cumulative spending and full-window budget headroom. |
| Essential spending | Set monthly essentials and change sensitivity by +15%. | A 29-day February with 2,900 minor units becomes 3,335 before other bills. |
| Delayed salary | Choose a receipt date and delay by three days. | 12,000 opening, 13,000 shock and 5,000 salary give −1,000 before receipt and 4,000 after. |
| Interruption | Apply one, three or six calendar months without income. Add emergency, education or moving costs. | Inspect first negative date, runway, peak recovery and monthly deficits. |
| Competing goals | Set a funding cap and priority. Override a contribution on the scheduled day. | Compare completion dates and minimums. A blank delay means one branch did not reach the target. |
| Income change | Apply a raise or cut once or monthly. Combine a reduction with increased essential spending. | Check daily available funds and funding constraints. |

A one-day income window omits its end date. Delay moves receipts beyond the horizon out of that run. Recurrences include their end date. A pause and a delay cannot cover the same date. Amount adjustments are signed deltas to the baseline. A cancellation or spending reduction is a credit assumption, so entering a larger credit than the underlying charge can imply negative net spend. Check the actual charge. A salary cut is an explicit fixed debit even on sampled days without a salary. Use interruption for a loss tied to actual receipt timing.

Goal allocations are earmarks inside the same account. Starting at 12,000 with 2,000 already earmarked and a 2,000 protected floor leaves 8,000 capacity before the monthly cap. A 6,000 shock reduces it to 2,000. A 1,000 minimum on a lower priority goal leaves at most 1,000 for the higher priority goal that day. The combined 4,000 earmarks and 2,000 available reconcile to 6,000 cash. A later shock can leave earmarks unbacked. Read goal progress alongside the shortfall indicator.
