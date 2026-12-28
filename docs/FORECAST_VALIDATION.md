# P06 · Validation protocol

**Hypothesis.** Aggregated historical paths or pooled regression can lower mean pinball loss against calibrated weekly repetition while preserving central 80% coverage. Freeze the sample generator, temporal boundaries, seeds and candidate grid before scoring. The historical P01 anomaly benchmark remains separate.

Run from the project root in the locked Python 3.12.16 environment.

```sh
npm run setup
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
npm run check
python backend/verify_forecast.py
PYTHONPATH=backend python -m app.forecast.evaluation > /tmp/forecast.json
python backend/forecast_benchmark.py > /tmp/served.json
```

Generate 600 days per profile. At origin t, features use indices strictly below t and outcomes use [t,t+h). Initial training origins 90 to 300 every 14 days, validation 335 and 370. Select by validation MAE, then expand training to include validation. Independent calibration origins 401 and 432. Held-out origins 470, 502, 534, 566. At each origin the observation window grows to 180 days then rolls. Earlier test outcomes may enter later history. No held-out labels update fitted parameters. All forecast windows finish before the next partition.

The models estimate aggregate income I, spend S and net N over h days. For joint paths, take every complete contiguous h-day block in the usable window. Preserve calendar order inside each block. Add the same vector of known future obligations to every path. Compute N = I − S **before** quantiles. Project the close as anchor + cumulative N and liquidity as the P05 liquidity anchor + cumulative N, with unchanged reserves. Category means sum to scenario spending and scenario income less spending equals scenario net. Separately fitted marginal medians need not reconcile. Daily ribbons are descriptive path percentiles, distinct from the selected endpoint bands.

For probability levels .025, .1, .5, .9 and .975, calibrate each point estimate by the same quantile of aggregate calibration residuals. For boosted quantiles, use residuals relative to each respective predicted quantile. Sort corrected values to prevent crossings. Raw joint blocks use empirical quantiles without residual offsets. Income is floored at zero and served amounts rounded to integer minor units. Coverage is marginal on synthetic data. Overlapping histories, shifts and non-exchangeable outcomes preclude a universal conformal guarantee.

Pinball loss at q is max(qe, (q−1)e) for residual e. Average across all five levels and test origins. Report median MAE, RMSE and scaled absolute error using h times the mean historical absolute lag-seven difference when positive. Interval score equals width plus 2/alpha times the distance outside the interval. Resample entire held-out user histories together 1,000 times for paired loss differences. The bootstrap retains within-user dependence but cannot capture alternative generators.

A target requires at least 300 scored origins, lower mean pinball than seasonal, 75–85% inclusive coverage at 80%, leakage and reconciliation tests, and documented limitations. The numeric eligibility flag alone never promotes a model. Recheck the selected serving code with forecast_benchmark.py. Keep exploratory category allocations, path event frequencies and daily bands separate from qualified target forecasts. Do not issue a personal confidence percentage. Real deployment needs independent prospectively collected evidence and privacy review.

## P07 downstream checks

P07 tests both P06 horizons, rejects missing anchors and unsupported histories, and checks paired differences on synthetic daily paths. The [simulation measurements](SIMULATION_ENGINE.md) concern conditional scenario stability and runtime. They do not change P06's frozen forecast scores. Prospective goal adherence, real-world coverage and intervention effects remain untested.
