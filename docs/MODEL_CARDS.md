# P06 · Model cards

Intended use is educational analysis of covered INR ledgers. Do not automate payments, borrowing decisions or fraud labels. All release metrics describe synthetic forecasts. Current history is reconstructed with the latest available observations, whereas historical evaluation freezes what was recorded at that close.

## Seasonal, rolling and exponential references

Repeat the last seven daily vectors, or use the median of the last 60 overlapping horizon sums, or multiply an exponentially weighted daily level by the horizon (decay 0.96). Correct each quantile using a separate calibration group. The rolling median is transparent and robust to isolated amounts but can miss an impending salary. It qualifies for short income and monthly expenditure. The weekly reference is particularly weak for monthly events.

## Historical blocks

Preserve aligned daily income, refunds and spending, with full-path aggregation before calculating percentiles. Cheap, interpretable and qualified for seven-day net and spending. Calendar phase is not aligned, rare obligations may be missed and overlapping paths are not independent trials. Uncorrected 30-day intervals failed on every target. Daily balances and path frequencies are exploratory. Endpoint calibration applies only to the selected marginal forecasts.

## Ridge

Pool histories across synthetic users. Standardise training features and penalise squared coefficients. Serving folds centering and scaling into the intercept and coefficients. Sum the intercept, timing, income, spending and net contributions, then add the quantile correction and known flows. Translated endpoints include their opening value. Contributions are associations, sensitive to correlated predictors. No causal claims. Both monthly models passed the frozen checks. Do not extrapolate to other currencies.

## Histogram gradient boosting

Compare squared-error and five quantile regressors. Search 7 and 15 leaves with 45 iterations. Some models passed and achieved lower loss than the selected releases. For example the seven-day boosted income model beat the median. They remain offline because the current runtime accepts only auditable numeric arrays and statistical rules. The compact release trades some accuracy for simpler verification and rollback. A future release may assess a constrained inference format on a fresh holdout. No deep model or third-party model service was required.
