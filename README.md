<div align="center">

# Cashronicle · Financial intelligence workspace

Review statement rows, reconcile spending and explore the transactions behind each account summary.

![Python](https://img.shields.io/badge/Python-123553?style=flat-square) ![Isolation Forest](https://img.shields.io/badge/Isolation%20Forest-087969?style=flat-square) ![Explainability](https://img.shields.io/badge/Explainability-594696?style=flat-square)

</div>

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

[Install the Android demonstration](apps/mobile/README.md) · [Mobile architecture](MOBILE_ARCHITECTURE.md) · [Android builds](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/workflows/android.yml)

Download the Cashronicle-demo artifact from a successful run. It contains a signed standalone APK with synthetic records. No production rollout has occurred.


## P09 · Verified conversational assistant · 31 December 2026

[PR #9](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/9)

Open Assistant, choose a ledger account and ask about activity in English, Hindi or Hinglish. Core answers run without an AI key. Review statement coverage and calculation details before relying on a figure. Apply the P09 migration for optional topic history.

[Assistant](CONVERSATIONAL_AI.md) · [API](docs/assistant-api.md) · [Tools](TOOL_REGISTRY.md) · [Retrieval](RAG_ARCHITECTURE.md) · [Evaluation](LLM_EVALUATION.md) · [Safety](AI_SAFETY.md)

## P08 · Behavioural financial intelligence · 31 December 2026

[PR #8](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/8)

Open Reflection and choose an account. Check a purchase without external AI, then opt into Patterns, Labels, Journal, Experiments or Reminders as needed. Apply the [P08 migration](supabase/README.md) first. The old latest-statement purchase input is retired.

[Measures](BEHAVIOURAL_ENGINE.md) · [Consent](CONSENT_MODEL.md) · [Policy](NUDGE_POLICY.md) · [Safeguards](RESPONSIBLE_AI.md) · [API](docs/behaviour-api.md) · [Synthetic results](BEHAVIOURAL_EVALUATION.md)

## P07 · Financial decisions

Open **Explore scenarios** from the account overview or current financial twin with amounts visible. Enter income, essentials and a monthly funding cap. Add goals or shocks and compare up to three choices with the same baseline. **Replay** uses the saved evidence. **Recalculate copy** uses current data. Nothing is posted to the ledger.

[Examples](docs/SCENARIO_LIBRARY.md) · [Equations](docs/MATHEMATICAL_MODEL.md) · [Measurements and limits](docs/SIMULATION_ENGINE.md) · [API](docs/ledger-api.md) · [Migration](supabase/README.md)

Sampling requires eligible P06 INR evidence for 7 or 30 days. Longer projections are assumption-driven. No outcome is guaranteed.


## P06 · Forecasts

Open **Explore outlook** on the account overview or financial twin. Choose 7 or 30 days. Forecasts need at least 90 contiguous days of declared INR statements and repeated income. Missing coverage is unknown. Balance estimates require a verified anchor. The dashboard uses the earlier of yesterday and the period end. Scenario frequencies are exploratory. Only synthetic data has been evaluated.

[Architecture and API](docs/ML_ARCHITECTURE.md) · [Reproduce](docs/FORECAST_VALIDATION.md) · [Results](docs/EVALUATION_REPORT.md) · [Decision](docs/adr/0006-forecast.md)

## P05 · Financial twin

[Replay decisions](docs/adr/0005-twin.md) · [Equations](docs/MATHEMATICAL_MODEL.md) · [API](docs/ledger-api.md) · [Migration](supabase/README.md)

For synthetic testing apply all four migrations in order. Open Financial twin after granting financial consent. Choose a currency and date range, supply known opening balances, record holdings and liabilities, and confirm the inventory. Inspect daily liquidity or net worth with the date slider. Set the information cutoff to reconstruct an earlier view of the same dates. Current corrections remain available through Latest records. Dues are assumptions and never post to the ledger. Review the coverage panel before interpreting results.

## P04 · Responsive dashboard

[Screen inventory](SCREEN_INVENTORY.md) · [Design system](DESIGN_SYSTEM.md) · [Components](UI_COMPONENTS.md) · [Decision record](docs/adr/0004-dashboard.md)

For synthetic staging, apply the identity, ledger and [dashboard](supabase/migrations/202612260003_dashboard.sql) migrations in order. Configure the public client and private API as described below. Sign in, grant financial processing in Privacy, then create an account. Preview a CSV, inspect questionable rows and confirm. Use the account and date selectors to compare activity with the summary. Only declare a statement range if it actually covers that period.

Spending mix and merchants use gross purchases. Expenditure includes refund adjustments. Unknown balances remain unavailable. Recurring dates are timing estimates. Dashboard limits are account-specific. The existing assistant and reflection use latest statement context separately. This web build has no automatic bank sync, PDF import or native Android package.

## P03 · Canonical financial ledger

[API and worked example](docs/ledger-api.md) · [Migration and recovery](supabase/README.md) · [Calculation definitions](docs/adr/0003-ledger.md) · [Verification](DEVELOPMENT_HANDOFF.md)

Use synthetic data until hosted staging checks pass. Preview CSV rows before confirmation, review ambiguous purchases and retrieve financial facts by account, currency, period and revision. The research benchmark below remains separate from authoritative accounting.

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

## Development

Use Node 24.24.0 with npm 11.21.3 and Python 3.12.16. Run from the repository root. Use npm and package-lock.json for the TanStack Start web client. Keep the Lovable Vite preset. Do not generate a second lockfile.

```sh
python -m venv .venv
source .venv/bin/activate
npm run setup
npm run check
```

On Windows PowerShell activate with `.venv\Scripts\Activate.ps1`. Setup installs locked web and Python development packages. For an API-only environment install `python -m pip install -r backend/requirements.txt`. The development lock includes runtime, testing and research dependencies. Regenerate the runtime lock first, then the development lock using the uv commands in their headers (uv 0.13.15).

| Command | Purpose |
|---|---|
| npm run dev | Web development server |
| npm run backend | FastAPI on port 8000 from the activated environment |
| npm run lint | ESLint including formatting, no warnings allowed |
| npm run typecheck | Strict TypeScript validation |
| npm run test:all | Offline Vitest and pytest with coverage |
| npm run benchmark | Compare all three synthetic runs with benchmark.json |
| npm run build | Production web build |
| npm run check | Dependency checks and all verification steps |

For local integration copy .env.example to .env.local and backend/.env.example to backend/.env. Replace placeholders with local service settings. Never expose service-role or AI keys via VITE variables. Tests inject offline settings and need no account. Use synthetic statements only.

Pull requests and main pushes run read-only verification and publish coverage summaries. No release or deployment is triggered by this workflow. Frontend coverage includes src TS/TSX files. Python coverage measures backend/app. A passing build alone does not verify live provider connections or production readiness.

## P02 · Identity and financial privacy

Start with [security configuration](SECURITY.md) and [migration and recovery](supabase/README.md). Use only synthetic data. Copy the web template to .env.local and the backend template to backend/.env. Configure the same Supabase project, public browser key, server-only privileged key and API origin. Enable email verification and allow the documented redirects. Use HTTPS for production.

Run npm run setup and npm run check. Start npm run backend and npm run dev in separate terminals. Register, verify the email, then use Settings → Privacy to select permissions. For a restricted offline development session without ledger access set VITE_DEV_DEMO=true in .env.local and restart the development server. Production ignores that flag.

[Status](PROJECT_STATUS.md) · [Development handoff](DEVELOPMENT_HANDOFF.md) · [Identity decision](docs/adr/0002-identity.md) · [Changelog](CHANGELOG.md)
