# P06 · Experiment record

28 December 2026 · [Code](https://github.com/Anant-Arora/pixel-perfect-show-5762/tree/736d4e0d8b6309c79bdf3cc2981a62d77b9486c7) · [Protocol](FORECAST_VALIDATION.md) · [Tables](EVALUATION_REPORT.md)

| Run | State | Evidence |
|---|---|---|
| P01 replay | Passed | Exact reference comparison at 7, 42, 91 |
| P06 pooled | Executed | 1,008 train, 126 validation, 168 calibration and 504 eligible final origins per horizon. Fit after validation uses 1,134 observations. Ridge alpha 1 or 100, histogram leaves 7 or 15. |
| P06 ablation | Executed | no_calendar removes the first eight timing, transaction intensity and short trend inputs. Remaining lagged statistics still encode time. |
| P06 stress | Executed | Shift, seasonal, irregular and other cohorts reported separately. Missing histories abstain. 30-day shift spending hit rate 69.4%. |
| P06 export | Passed | Coefficients reconstruct fitted predictions. Repeated frozen runs reproduced score objects and release parameters. No tuning against final labels. |
| P06 paths | Executed | Report includes event Brier, ten-bin calibration and independent month-end diagnostics. High calibration error limits interpretation. |
| P06 integration | Passed locally | Synthetic 180-day CSV through authenticated ledger, twin RPC, both forecast endpoints and stale, revoked and cross-user checks. |
| External validation | Pending | No real-user claim. Require consent, staging review, independent sample and prospectively frozen protocol. |

The estimator and operating choices were reviewed after comparing held-out scores. This is selection on a common benchmark, not a second untouched confirmation study. Reserve a fresh population for future model changes.
