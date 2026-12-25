<div align="center">

# Cashronicle · Explainable transaction analytics

Measure unusual debit amounts against earlier activity and compare transparent statistics with an anomaly model.

![Python](https://img.shields.io/badge/Python-123553?style=flat-square) ![Isolation Forest](https://img.shields.io/badge/Isolation%20Forest-087969?style=flat-square) ![Explainability](https://img.shields.io/badge/Explainability-594696?style=flat-square)

</div>

[Feature integration](backend/app/preprocessing/feature_builder.py) · [Research runner](backend/experiment.py) · [Results](backend/benchmark.json)

## Two separate paths

```mermaid
flowchart LR
 A[Normalized transactions] --> B[Earlier category history]
 B --> C[Median and MAD]
 C --> D[Aggregate debit audit]
 E[Seeded synthetic ledger] --> F[Chronological split]
 F --> G[Isolation Forest]
 F --> H[Robust baseline]
 G --> I[Two-feature attribution]
```

The [local audit](backend/app/preprocessing/explanations.py) adds `reports.feature_builder.debit_audit` during preprocessing. It counts eligible entries, short histories, unusually high values and values above twice the median. No merchant names, row IDs or individual amounts are included in these new counters. The research model runs separately. The existing external AI integration is outside this local experiment.

## Reproduce the experiment

From a fresh Python 3.12 environment, run these commands without credentials or statements.

```bash
cd backend
python -m pip install -r requirements-research.txt
python -m unittest discover -s tests -p test_explanations.py
python experiment.py
```

| Seed | Training features | Test rows | Robust score AP | Isolation Forest AP |
|---:|---:|---:|---:|---:|
| 7 | 456 | 240 | 0.8703 | 0.8514 |
| 42 | 456 | 240 | 0.8867 | 0.8178 |
| 91 | 456 | 240 | 0.9142 | 0.8841 |

**The robust score led all three runs.** Each sample has 720 days, with 24 artificial upward spikes among the final 240 observations. The injection strategy favors a one-sided detector. Average precision here measures recovery of the injected events only. It does not establish fraud detection or user benefit.

## How explanations work

- Each category uses up to 60 earlier debits. The first eight establish history. Same-day entries are scored before updating history.
- The scale is the largest of 1.4826 times median absolute deviation, 10% of the median, and 0.01. Values above 3.5 scale units trigger the robust flag.
- A 128-tree Isolation Forest uses standardized deviation and amount-to-median ratio. Two-feature Shapley contributions compare both feature orders against the fixed reference (0, 1). The runner verifies that contributions plus the reference equal the anomaly score. Correlated features limit causal interpretation.

## Application

The existing web app and Python API retain their own dependencies and service configuration. For the frontend use `npm ci` followed by `npm run dev`. Keep real bank statements and credentials out of this public repository.
