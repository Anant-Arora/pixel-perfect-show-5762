# P06 · Release registry

Release p06.1 · daily-v1 · synthetic-v1 · INR only · synthetic evaluation passed on selected marginal targets. No customer validation. [Frozen results](EVALUATION_REPORT.md) · [Reproduction](FORECAST_VALIDATION.md)

| Target | 7 days | 30 days |
|---|---|---|
| External income | Rolling median with calibration | Standardised ridge, alpha 100 |
| Spending | Empirical joint blocks | Rolling median with calibration |
| Net and translated closes | Empirical joint blocks | Standardised ridge, alpha 100 |

Training and validation use synthetic indices through 399 at most for the final 30-day fit, 376 for the 7-day comparisons. Calibration ends at 461 and 438 respectively. Seeds 17, 29 and 53 generate the populations. Boosting uses random state 17. Per-target metrics, correction vectors and folded ridge parameters live in backend/app/forecast/release.json. The 7,990-byte release is validated against a pinned SHA-256 and feature, dataset and model versions. The digest detects accidental change within trusted source control. It is not a signature. Never load untrusted binary estimators.

To review a candidate, run the frozen protocol, generate registry.manifest(report), compare metrics, review failures and require a new explicit release decision. No hot reload from remote storage. Keep the manifest, digest and code in one reviewed change. Roll back by redeploying the prior verified commit and matching asset. If unavailable, disable the forecast panel and endpoint together. A corrupt or incompatible release returns an unavailable estimate. No automatic fallback to a failed candidate. No MLflow server is needed for one compact asset.
