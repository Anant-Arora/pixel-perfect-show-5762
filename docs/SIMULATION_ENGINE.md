# P07 · Account decision engine p07.1

The dashboard and current financial twin open the same account planner. Every result uses the account's local day and posted balance as known at the source timestamp. The current day may still be incomplete. The first projected date is tomorrow. A missing opening balance stops a run. Treat incomplete coverage as provisional.

## Source and persistence

Read the P05 vintage through the P06 account filter. Transfers already affect the selected account's opening balance. No transfer is invented in future periods. Exclude unassigned currency-wide obligations and reserves when more than one account shares a currency, warn the user and require explicit assumptions for their share. P06 rejects ambiguous commitments. For a single account apply confirmed active dues once, including debt service as a cash payment only. No loan principal or asset value is inferred. A protected floor combines the highest active goal floor, declared account reserve and selected emergency amount. It limits contributions. Other spending can breach it.

Save by independently rebuilding the source and evaluating the plan on the server. The account document retains original inputs, daily income and net spending pairs when sampled, goal settings, dated dues, source revisions, model identity and summary closes. No simulated transactions or per-draw paths are stored. A name change cannot change this evidence. Replay uses frozen inputs. Recalculation makes a fresh draft and retains absolute event dates. Adjust dates that have passed. Changing the day, goal generation or owner twin revision flags a previous comparison as stale, possibly even for an unrelated account update.

## Evidence boundary

Run P06 predict first. Only 7 and 30 days, INR, at least 90 consecutive covered days, 24 postings, repeated income, positive spending, verified balance and P06 release and quality checks qualify. The verified balance can require more history than the minimum. Keep limitations on limited releases. A rejected empirical run returns an error. Choose zero draws to continue deterministically. Never extend short windows recursively.

Draw whole contiguous blocks with replacement using Python 3.12 Random(seed). Aggregate mutually exclusive P06 categories per day, preserving refunds and removing matched historical payments before adding future dues. Replace the baseline income and essentials with those pairs. Apply the same branch transformations and goal policy to every block. Reuse offsets across branches and evaluate repeated windows once per branch. The deterministic sensitivity slider also scales positive variable spending in sampled paths. Rules for delaying receipts affect all baseline income in a selected window. Additional event income stays explicit.

These conditional frequencies depend on historical recurrence. Overlapping windows are dependent. This model does not estimate unobserved shocks, payday alignment, behavioural response or causal effects. P06 marginal validation does not validate goal completion or shortfall probabilities. No individual calibration or research novelty is claimed.

## Verification and measured cost

Run from repository root after npm run setup with OPENBLAS_NUM_THREADS=1 and OMP_NUM_THREADS=1.

```sh
npm run check
python backend/verify_forecast.py
python backend/forecast_benchmark.py
python backend/planning_benchmark.py
python -m pytest -q backend/tests/test_planning.py
```

The existing Actions job runs the new tests via pytest and Vitest discovery and the regression via npm run benchmark. Follow [database isolation instructions](../supabase/README.md) for disposable PostgreSQL and PostgREST.

Synthetic CPU measurements from one local check, 30 days, four weekly goals and 180 paired observations. Medians over 21 runs exclude network, storage, P06 preparation and rendering.

| Work | Time |
|---|---:|
| One prepared path with allocation and reporting | 0.136 ms |
| Deterministic pair | 0.536 ms |
| Baseline plus three alternatives | 1.092 ms |
| Four branches, 512 draws | 31.815 ms |
| Eight sampled comparisons across four threads, total | 330.66 ms |

One sampled comparison peaked at 201.53 KiB of traced Python allocations. This excludes process overhead. All eight concurrent results equalled the serial reference. Seed 42 shortfall frequencies for the first purchase were 42.19%, 43.75%, 41.80% and 41.02% at 64, 128, 256 and 512 draws. The last half-prefix comparison differed by 0.78 percentage points. This is a numerical stability diagnostic for one example. It cannot establish forecast accuracy. Before real-world claims, evaluate rolling origins, separated household holdouts, calibration by history length, seasonal block alternatives and paired policy sensitivity. Observe actual adherence separately from simulated goal completion.
