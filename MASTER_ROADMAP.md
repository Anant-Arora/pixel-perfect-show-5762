# Master development roadmap

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

P10 adds the Android client and internal APK pipeline on P09 main 71d6e30. Require Android build, emulator and engineering checks for integration. Keep physical-device acceptance, hosted identity and data isolation checks, accessibility review and dependency remediation open before production. P11 awaits Master Control.

## P09 · Verified conversational assistant · 31 December 2026

[PR #9](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/9)

P09 implements account-scoped tools, multilingual grammar, deterministic evidence and consented topic history. P10 can consume the [versioned contract](docs/assistant-api.md) after merge. Maintain synthetic staging until retention, independent language evaluation and deployment rehearsal are complete.

## P08 · Behavioural financial intelligence · 31 December 2026

[PR #8](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/8)

P08 builds on accepted P07 e3bab28. Keep adaptive learning offline. Require passing verification and isolation checks before merge. Before hosted activation, apply the migration in staging and schedule decision expiry. Next is P09 verified conversational tools. Exclude journal content and preserve account permissions.


## P07 · Decision simulation · 28 December 2026

[PR #7](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/7) builds on P06 main 1ff5798. Synthetic checks cover goal allocation, stress tests, opportunity costs and frozen replay. [Methods and results](docs/SIMULATION_ENGINE.md) · [Examples](docs/SCENARIO_LIBRARY.md) · [Architecture](docs/adr/0007-planning.md).

The local pipeline passed with 146 backend and 37 frontend tests, 78% backend statement coverage and a production build. Hosted database rollout and individual calibration remain pending. Review P08 separately after integration. Earlier entries are historical.


## P06 · Financial forecasting · 28 December 2026

[PR #6](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/6) · Synthetic evaluation only

P05 merged at f638ad7. P06 synthetic implementation and evaluation are complete on the feature branch. See [gates](docs/FORECAST_VALIDATION.md) and [handoff](DEVELOPMENT_HANDOFF.md). After integration verification, review P07 with Master Control. The historical entries below describe earlier snapshots.

## P04 · Responsive financial workspace · 26 December 2026

[PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4) · Synthetic verification only. No hosted database or production deployment.

P04 delivered the responsive ledger workspace. The earlier P03 assignment and baseline below are historical. Review P05 next. Hosted release, native development and forecasting remain separate.

## Earlier records

## 26 December 2026 · P03 merged · synthetic verification passed

[PR #3](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/3) · [PR CI](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51971090304) · [main 661d28dfba123f1b0093364120ad7ae9e17261c5](https://github.com/Anant-Arora/pixel-perfect-show-5762/commit/661d28dfba123f1b0093364120ad7ae9e17261c5) · [main CI](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51971337789)

P03 adds an owner-scoped PostgreSQL ledger, CSV preview, per-row review, atomic retries, classification history, linked transfers and exact account-period reports. [API guide](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/661d28dfba123f1b0093364120ad7ae9e17261c5/docs/ledger-api.md) · [ADR 0003](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/661d28dfba123f1b0093364120ad7ae9e17261c5/docs/adr/0003-ledger.md).

All 13 web and 85 backend tests passed. Local line coverage was 6.75% on web and statement coverage was 75% on backend. Lint, typecheck, production build and seeds 7, 42 and 91 passed. Disposable PostgreSQL 19 locally and 16 on Actions exercised owner isolation and PostgREST integration with synthetic Auth. No hosted database or production data changed. Rehearse the P03 migration, restore and legacy account assignment in staging before real use.

Next dependency is P04. Replace mock and capped dashboard reads with the same account, currency, period, revision and coverage as the ledger. Test loading, empty, stale, correction and recovery states. Leave forecasts disabled.

## Standing engineering direction · 26 December 2026

The project owner authorises full redesign or replacement of the frontend, backend, data model, ML architecture, stack and repository structure whenever this better serves the intended user experience and requirements. Earlier preferences for preserving specific implementations are superseded. Choose complexity where it improves a measurable outcome.

Keep work coordinated by phase. Document any changed contracts and migrate affected clients together. Protect existing user data, consent and account isolation. Use reversible migrations and a tested rollback path for substantial changes. Before merging, verify the affected journeys end to end with synthetic data, including loading, empty, failure and recovery states. Check financial totals across screens and services, measure performance on relevant workloads, and compare replacement models against reproducible baselines. Report any untested paths explicitly. This direction does not authorise destructive production operations or rewriting published Git history.

## 26 December 2026 · P02 merged

[PR #2](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/2) · [main 5bbd3a6696ffa19280a978ac5e4d874bae40fe17](https://github.com/Anant-Arora/pixel-perfect-show-5762/commit/5bbd3a6696ffa19280a978ac5e4d874bae40fe17) · [CI passed](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51925887173)

13 Vitest and 52 pytest cases passed locally. Web line coverage 6.75%, backend statement coverage 74%. Local PostgreSQL and the PostgreSQL 16 CI service verified owner policies with synthetic provider tables. The production build and three benchmark seeds passed. No hosted deployment, real records or live Auth tests. Staging configuration, migration rehearsal, email, MFA, withdrawal, processor retention and restore checks remain open. P03 can proceed with synthetic fixtures.

26 December 2026 · Proposed sequencing and thresholds. Current findings are tied to [the audit](PROJECT_STATUS.md). Owner numbers refer to [specialised chats](DEVELOPMENT_HANDOFF.md). A gate is a future test unless explicitly evidenced.

## Release strategy

First prove synthetic import → scoped ledger → reconciled dashboard. P00 research recovery can run alongside P01. The engineering dependency chain is P01 → P02 → P03 → P04. P05–07, P08, P09 and P10 can then progress in parallel subject to the dependencies below. An Android core release can omit advanced features if disabled and documented. P11 is optional. P13 follows Android.

A phase closes only after its gate passes, a reviewer checks the evidence and the control records are updated. A rejected model can close an experiment with a negative result while its product feature stays disabled.

## P00 · Evidence and research reconciliation

**In progress** · Chats 01 + 08 · Dependencies — None

- **Objective** — Establish a defensible project record.
- **Current implementation** — Source pinned and planning titles recovered. Manuscript variants disagree.
- **Proposed improvements and technical requirements** — Versioned claim register and immutable experiment references.
- **Implementation steps** — Index saved versions, compare CMT attachment with the recovered experiment snapshot, map each reported table and replay to code or flag for revision.
- **Testing requirements** — Compare author lists and rerun linked experiments independently.
- **Acceptance criteria** — All 35 IDs mapped and every paper claim classified. Verified submitted version and mentor decision recorded.

## P01 · Reproducible engineering baseline

**Verified complete · 26 December 2026** · Chats 09 + 02 · Dependencies — Pinned P00 source only

- **Objective** — Make a fresh checkout testable.
- **Current implementation** — [PR #1](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/1) merged at 2561a30. [PR CI](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51923282740) and [main CI](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51923475825) passed. Main ran 5 web and 32 backend tests, lint, types, build and exact benchmark comparison for seeds 7, 42 and 91. Live provider and tenant isolation checks remain in P02.
- **Proposed improvements and technical requirements** — Single package manager, locked API and research environments, synthetic config and CI.
- **Implementation steps** — Resolve missing dependencies, align smoke test to payload, fix unsafe accesses, isolate formatting, run all checks on pull requests.
- **Testing requirements** — Clean install twice, build, lint, type-check, routes, CSV and anomaly regression.
- **Acceptance criteria** — Two clean CI runs, zero type and lint errors, zero failing checks and all three seeded results reproduced.

## P02 · Identity and privacy

**Merged · synthetic verification passed · hosted verification pending** · Cybersecurity, Authentication & Data Privacy leads. Backend, System Architecture and Testing support. Dependencies — P01 passed.

- **Objective** — Prove account isolation before storing user data.
- **Current implementation** — Supabase identity, verified sessions, RLS, permission receipts, export and account deletion merged in PR #2. Hosted verification pending.
- **Proposed improvements and technical requirements** — Versioned migrations, ownership policies, consent ledger, retention and redacted logs.
- **Implementation steps** — Inventory every table and prompt, recreate schema, restrict service access, implement revocation and deletion.
- **Testing requirements** — Two synthetic users plus signed-out and expired sessions across every operation. Check deletion and logs.
- **Acceptance criteria** — All supported operations tested, zero cross-account records or sensitive test markers in logs, deleted data inaccessible under documented retention rules.

## P03 · Statement ingestion and ledger

**Merged · synthetic gates passed · hosted rehearsal pending** · Backend, Database & Transaction Intelligence leads. System Architecture, Security and Testing support. P02 passed the synthetic gate. Hosted verification remains required before real data.

Master Control verified [PR CI](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51925723375) and the merged main job logs for 5bbd3a6. All 65 tests, PostgreSQL isolation job and benchmark comparison passed. P03 replaced silent truncation and separate batch writes while retaining bounded reads and owner controls.

- **Objective** — Make imports accurate and repeatable.
- **Current implementation** — Versioned preview, bounded CSV import, exact account postings, transfer matching and rollback verified. See the P03 evidence above.
- **Proposed improvements and technical requirements** — Minor-unit money, currency, local dates, account and source IDs, staging and transaction boundary.
- **Implementation steps** — Bound reads, validate date and column mapping, preview exceptions, reconcile debits and credits, commit once with retry keys.
- **Testing requirements** — At least three CSV layouts, refund, transfer, same-day purchases, overlapping imports, oversized input and interrupted write.
- **Acceptance criteria** — Exact totals on every approved fixture, zero extra rows on retry, zero partial rows after interruption and all out-of-period entries flagged.

## P04 · Trustworthy dashboard

**Web implemented · synthetic checks passed** · Android Application, Frontend & UI/UX leads the existing web dashboard. Backend, System Architecture and Testing support. Dependencies — P03 verified on synthetic data.

Master Control verified PR #3, merge 661d28d and both CI jobs on main. 13 web and 85 Python tests passed, alongside the PostgreSQL isolation job and all three benchmark seeds. No hosted release clearance. Use account and revision scoped P03 reads and reconcile every displayed figure before P04 closure.

- **Objective** — Show the same figures across all surfaces.
- **Current implementation** — Revisioned dashboard with full-report totals and paginated postings. AI tools retain a separate latest summary.
- **Proposed improvements and technical requirements** — Shared period queries, pagination, coverage flags and correction history.
- **Implementation steps** — Replace active mock values, compute pace and recurring evidence, expose missing periods, add calendar and recap behind flags, rank by explicit preferences.
- **Testing requirements** — Empty, sparse, leap-year, more than 1,000 rows and overlapping periods. Check correction undo and preference reset.
- **Acceptance criteria** — All enabled views agree to the minor unit. Zero demo values in signed-in mode. Every recurrence shows source dates. Undo restores totals.

## P05 · Twin and wealth history

**Pending** · Chats 02 + 03 · Dependencies — P04

- **Objective** — Reconstruct a person's financial state at a given date.
- **Current implementation** — No verified snapshot or asset register.
- **Proposed improvements and technical requirements** — Versioned ledger events, opening balances, liabilities, valuation times and currency rules.
- **Implementation steps** — Define balances and internal transfers, create dated snapshots, add manual assets and historical queries.
- **Testing requirements** — Replay with a late correction, paired transfers, missing prices and multiple currencies.
- **Acceptance criteria** — Exact balance identity on all fixtures, zero double-counted transfers, future rows never alter earlier as-known snapshots and unpriced assets labelled.

## P06 · Forecasting and confidence

**Implemented · synthetic validation passed** · Chats 03 + 08 · Dependencies — P05

- **Objective** — Estimate uncertainty before predicting user outcomes.
- **Current implementation** — See the P06 validation records and release registry.
- **Proposed improvements and technical requirements** — Time-based folds, naive baselines, interval scoring and model records.
- **Implementation steps** — Predeclare 7 and 30 day targets, build seasonal baseline, train quantiles, evaluate trends and show uncertainty.
- **Testing requirements** — Rolling origins, sparse histories, regime shifts, leakage checks and subgroup errors.
- **Acceptance criteria** — Report MAE, pinball loss and coverage per horizon. Promote only if mean pinball loss beats baseline and 80% interval coverage is 75–85% on the frozen evaluation set. Otherwise retain baseline or abstain.

## P07 · Goals and simulation

**Implemented · synthetic checks passed** · Chats 03 + 02 · Dependencies — P05 for deterministic work, P06 for probability claims

- **Objective** — Compare plans without changing records.
- **Current implementation** — Account planner with dated events, saved comparisons, constrained goals and P06 joint blocks.
- **Proposed improvements and technical requirements** — Isolated scenario state, explicit assumptions, reproducible seeded runs.
- **Implementation steps** — Implement target schedules, branch purchases, compare opportunity costs and stress income loss.
- **Testing requirements** — Zero-change, impossible target, month-end, shock and repeated-seed scenarios.
- **Acceptance criteria** — No writes to source ledger, zero-change path matches baseline, all deterministic cases match reference calculations and same seed reproduces results.

## P08 · Behaviour and nudge research

**Pending** · Chats 04 + 08 + 07 · Dependencies — P02 and P04, P00 evidence decision for paper claims

- **Objective** — Make optional interventions auditable and reversible.
- **Current implementation** — On-demand nudges and feedback exist. Journal absent. Research replay reproduced only in the standalone kit.
- **Proposed improvements and technical requirements** — Independent opt-ins, non-clinical descriptions, quiet hours, frequency limits, no-message action and versioned policy log.
- **Implementation steps** — Start with explicit labels, implement stop and purge, compare transparent rules with a separate research policy, record reasons for silence.
- **Testing requirements** — Opt-out, daylight transitions, missing labels, caps, repeat feedback and deterministic replay with frozen state.
- **Acceptance criteria** — Zero interventions after withdrawal or during suppression. All recorded synthetic choices replay exactly. No behavioural efficacy claim without approved study evidence.

## P09 · Verified conversational AI

**Implemented in PR #9** · Chats 05 + 07 · Dependencies — P04, plus P06 or P07 for those tools

- **Objective** — Make answers traceable to authorised calculations.
- **Current implementation** — Typed tools, revision checks, local responses and optional glossary suggestions.
- **Proposed improvements and technical requirements** — Typed read-only tools, period and currency metadata, evidence IDs, retention and output checks.
- **Implementation steps** — Route requests to deterministic functions, format verified numbers, validate all prompt inputs, expose citations, support erase and service failure.
- **Testing requirements** — At least 100 synthetic prompts including ambiguous dates, insufficient history, mixed currency, unavailable provider and revoked memory.
- **Acceptance criteria** — Every displayed financial figure matches calculator output and cited scope. All unsupported fixtures clarify or abstain. No cross-user retrieval or retained revoked memory.

## P10 · Android application

**Pending** · Chats 06 + 09 + 07 · Dependencies — P02 for shell, P04 for core, P09 for assistant

- **Objective** — Deliver a signed Android candidate.
- **Current implementation** — Responsive web only.
- **Proposed improvements and technical requirements** — Expo and React Native TypeScript proposal, shared API schema, secure platform storage and feature flags.
- **Implementation steps** — Prototype sign-in, import preview, ledger and insights. Add offline read policy and clear cache on exit. Package internal build.
- **Testing requirements** — Two supported Android versions including a physical device, rotation, accessibility, offline, interrupted import and expiry.
- **Acceptance criteria** — Signed candidate installs and updates. All critical journeys pass on both versions, logout clears private cache and no unresolved critical defects.

## P11 · Optional integrations

**Deferred** · Chats 02 + 03 + 07 · Dependencies — P03 for connectors, P05 for graph, P09 for documents and languages

- **Objective** — Expand only where users benefit.
- **Current implementation** — No verified provider, graph, private training or multilingual suite.
- **Proposed improvements and technical requirements** — Sandbox adapters, consent receipts, provenance, language fixtures and privacy review.
- **Implementation steps** — Evaluate each feature separately, sandbox sync, link entities, reference document spans, evaluate privacy and language parity.
- **Testing requirements** — Repeated events, revoked access, graph removal, unreadable documents and matched prompts per supported language.
- **Acceptance criteria** — Each enabled integration passes its own suite. Zero duplicate imports or post-revocation sync. Every document claim cited. Numeric parity across languages. Privacy claims independently reviewed.

## P12 · Android production and Play

**Pending** · Chats 10 + 09 + 07 · Dependencies — P10 and all enabled feature gates

- **Objective** — Release a recoverable supported product.
- **Current implementation** — No verified release pipeline.
- **Proposed improvements and technical requirements** — Separated staging, signing custody, privacy inventory, alerting and staged rollout.
- **Implementation steps** — Approve service targets, deploy staging, rehearse restore and rollback, review current policies, submit signed bundle after approval.
- **Testing requirements** — Synthetic load, failure and restore drill, store-track smoke test and disclosure walkthrough.
- **Acceptance criteria** — All production checklist items in scope signed off, measured restore and latency within preapproved targets, zero open critical or high release risks. Record actual store approval and rollout separately.

## P13 · iOS expansion

**Deferred** · Chats 06 + 10 · Dependencies — P12 and platform review

- **Objective** — Validate iOS independently.
- **Current implementation** — No tracked iOS project.
- **Proposed improvements and technical requirements** — iOS signing, secure storage, permissions, accessibility and release configuration.
- **Implementation steps** — Reuse contracts, adapt file import and session handling, distribute internal candidate and review disclosures.
- **Testing requirements** — Two supported iOS versions, physical device, background resume, deletion and update.
- **Acceptance criteria** — All Android core journeys pass on iOS, zero unresolved critical issues, signed build and separate store decision recorded.
