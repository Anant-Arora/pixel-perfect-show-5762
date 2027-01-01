# Development handoff

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

Android Application Development owns the client and build workflow. Based on P09 main 71d6e30. See [implementation and acceptance steps](apps/mobile/README.md), [architecture](MOBILE_ARCHITECTURE.md) and [ADR 0010](docs/adr/0010-mobile.md). The change introduces an isolated npm lockfile, native screens, tests, release variants and Android CI. No migration or API change. Existing P02–P09 services remain authoritative.

The initial APK passed offline installation and launch on API 30 and 35. Check final head and merge runs separately. Use synthetic staging for redirects, consent enforcement, import recovery and result parity. Open gates include real-device testing, audit findings, accessibility and security review, release keys, hosted verification and store approval. Next step is independent P10 acceptance by Master Control.

## P09 · Verified conversational assistant · 31 December 2026

[PR #9](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/9)

Conversational AI & Intelligent Financial Assistant built on P08 a3441b6 on feature/p09-verified-conversational-ai. Reuses financial and behavioural consent, ledger, twin, forecast, planning and reflection. No new runtime dependency. Apply the topic migration and verify retention before deployment.

Local checks passed 201 backend and 46 web tests, 78% backend statement coverage, lint, typecheck, build and P01/P06/P07/P08 regressions. The language benchmark covers 330 synthetic single turns and six follow-ups. See [results and limits](LLM_EVALUATION.md), [API](docs/assistant-api.md) and [ADR](docs/adr/0009-assistant.md). Review final PR checks and merge history for release status. No production rollout or Android code. P10 should reuse scope and evidence validation.

## P08 · Behavioural financial intelligence · 31 December 2026

[PR #8](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/8)

Behavioural Intelligence & Financial Psychology implemented deterministic reflection, consent-scoped habit measures, a separate journal, purchase labels, experiments, reminder suppression and offline contextual research. See [ADR 0008](docs/adr/0008-behaviour.md), [API](docs/behaviour-api.md), [migration](supabase/README.md) and [evaluation](BEHAVIOURAL_EVALUATION.md).

The feature/p08-behavioural-financial-intelligence branch builds on P07 e3bab28. No new dependencies. Local suites passed 165 backend and 40 frontend tests. Synthetic replay matched all 12,000 records. PostgreSQL tests exercise owner boundaries, withdrawal, erasure, concurrent selection and retention. See PR checks and merge history for canonical commit and verification. No production migration, real-user experiment or device delivery. P09 may consume approved deterministic facts and must exclude journal content.


## P07 · Decision simulation · 28 December 2026

[PR #7](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/7) builds on P06 main 1ff5798. Synthetic checks cover goal allocation, stress tests, opportunity costs and frozen replay. [Methods and results](docs/SIMULATION_ENGINE.md) · [Examples](docs/SCENARIO_LIBRARY.md) · [Architecture](docs/adr/0007-planning.md).

The local pipeline passed with 146 backend and 37 frontend tests, 78% backend statement coverage and a production build. Hosted database rollout and individual calibration remain pending. Review P08 separately after integration. Earlier entries are historical.

1. P07 financial decisions and goals.
2. Financial Digital Twin and Predictive Simulation.
3. Compare choices while preserving actual balances.
4. Constrained funding, daily scenarios, P06 sampling, saved versions and responsive controls.
5. New planning domain, API, migration, benchmark, tests, UI, ADR, scenario library and simulation report.
6. Updated router, export, dashboard and twin, security and isolation suites, benchmark script and project records.
7. Additive account_plans and service-only plan_commit.
8. Account planning workspace, compare, save and replay. See the ledger API.
9. No new packages.
10. Local checks above plus disposable PostgreSQL/PostgREST, P06 benchmark, anomaly seeds 7, 42 and 91, and Chromium at 360, 390, 768, 1024 and 1440 px with synthetic identity.
11. Session and consent enforcement, owner RLS, export, cascade and revision checks.
12. Integer cash and earmarks, daily priority policy, common historical blocks.
13. No empirical long horizons, causal evidence, hosted verification or native release.
14. Rehearse provider migration and verify real-session permission changes before release.
15. P02 consent, P03 ledger, P04 shell, P05 twin, P06 observations.
16. feature/p07-financial-decision-simulation and PR #7. GitHub records the final merge and workflow results.
17. README, control documents, API, database, equations, validation, simulation, scenarios and ADR 0007.
18. P08 requires separate authorization.


## P06 · Financial forecasting · 28 December 2026

[PR #6](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/6) · Synthetic evaluation only

1. P06 · Probabilistic financial forecasting and explainability.
2. Artificial Intelligence, Machine Learning and Data Science.
3. Provide evidence-backed 7/30-day projections.
4. Shared covered histories, offline evaluation, selected endpoint estimates, path risk and replay.
5. Created backend/app/forecast, backend/app/api/forecast.py, tests, benchmark and release verifier, forecast panel and styles, ML records and ADR 0006.
6. Updated FastAPI router, dashboard, twin, database journey, workflow and control records.
7. No migration or hosted operations.
8. POST /v1/accounts/{account_id}/forecast and /forecast/history.
9. No new package. Use locked development dependencies for research.
10. Local npm run check passed. 129 backend, 35 web, 78% backend statement coverage, 18.65% frontend line coverage, one Starlette warning. PostgreSQL 19 and PostgREST 13.0.7 integration passed. Both benchmark paths verified.
11. Existing financial permission, session and owner checks. No new stored customer data or third-party processing.
12. [ADR 0006](docs/adr/0006-forecast.md). Reconstruct historical results instead of storing private forecasts.
13. INR only, synthetic performance, overlapping scenario paths, imperfect calibration, no guarantee of actual outcomes. Historical reconstruction uses this release.
14. Verify staging, obtain independent evidence and improve calibration on changes in behavior.
15. Depends on P02 financial consent, P03 ledger, P04 web workspace and P05 journal.
16. feature/p06-probabilistic-financial-forecasting based on f638ad7. Implementation through 736d4e0. Use the linked PR for the authoritative merged SHA and CI.
17. [Architecture](docs/ML_ARCHITECTURE.md), validation, experiment record, results, registry, cards, dataset provenance and control records.
18. Recommend P07 review after merge verification. No P07 implementation included.

## P05 · Financial twin · 27 December 2026

[PR #5](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/5) · Synthetic verification only. Apply the [P05 migration](supabase/migrations/202612270001_twin.sql) after P04 in isolated staging.

1. P05 · Personal financial digital twin, wealth intelligence and temporal reconstruction.
2. Personal Financial Digital Twin & Predictive Simulation conversation.
3. Reproduce the owner's recorded financial position at a financial date and a separate information cutoff.
4. Replay account balances, manual valuations, debts, reserves and scheduled obligations. Compare daily closes and inspect evidence in the responsive workspace.
5. Created backend/app/twin/, backend/app/api/twin.py, backend/tests/test_twin.py, src/components/cashronicle/twin/, supabase/migrations/202612270001_twin.sql, ADR 0005 and the mathematical model.
6. Updated API registration, export, security tests, shell, workspace tests, PostgreSQL suite, migration and API guides, README, status, changelog and handoff.
7. Additive twin_events and twin_days, owner keys, RLS, baseline backfill, transaction triggers, revision lock and two RPCs. No hosted database changes.
8. GET /v1/twin/state with dated aliases and POST /v1/twin/events. Same envelope for dashboard, history, indicators, comparison, register and quality.
9. No new application or CI package. Local browser verification used temporary Chromium and Playwright.
10. Local npm run check passed. 32 frontend tests, 105 backend tests, web line coverage 17.90%, backend statement coverage 78%, twin engine 95%. TypeScript, lint, production build and seeds 7, 42 and 91 passed. PostgreSQL 19 and PostgREST passed isolation, retries, concurrent writes, historical rollback of classifications, currency separation, late postings, export and erasure. Chromium widths 360, 390, 768, 1024 and 1440 had no document overflow. A mobile-width add and privacy toggle passed with synthetic authentication, preference doubles and intercepted transport to FastAPI and PostgreSQL.
11. Current financial consent and owner session required. Known-at views are read-only in the UI. Manual entries are never sent to a model.
12. ADR 0005 records checkpoint replay, observation semantics and explicit inventory confirmation. Monetary state uses integer minor units.
13. Historical information starts at migration for legacy accounts. Unknown anchors, coverage gaps, unpriced assets and estimated recurrence need review. No FX, live prices, probabilistic forecast or mobile binary. Bound of 366 days and 50,000 selected postings. No production or hosted Auth tests.
14. Rehearse migration and recovery, verify hosted permissions, valuation workflows, page accessibility and concurrent load. Confirm real-world identity mapping for differently named duplicate holdings.
15. P02 identity and consent, P03 ledger revisions and P04 dashboard controls.
16. feature/p05-personal-financial-digital-twin from fe7c5c3 · [PR #5](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/5).
17. API guide, equations, ADR, migration guide and release records updated. Master Control records maintained separately.
18. P06 · Forecasting and confidence. Pin the information cutoff in each backtest and measure calibration before surfacing probabilities.

Local synthetic single-run timings in seconds with the application and disposable database on the same host. At 1,000 postings, the first requested range took 0.096, a pinned replay 0.078 and a later one-day checkpoint read 0.027. At 10,000 the corresponding times were 0.773, 0.689 and 0.026. The 11,000-row combined period took 0.596. The next backdated write took 0.070 and its updated one-day close took 0.024. Existing connections and database buffers were warm. These are not throughput or latency guarantees.

## P04 · Responsive financial workspace · 26 December 2026

[PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4) · Synthetic verification only. No hosted database or production deployment.

1. P04 · Advanced financial dashboard and unified ledger experience.
2. Android Application Development, Frontend Engineering and UI/UX, web scope.
3. Replace signed-in demo figures with reconcilable account facts and let users inspect and correct the supporting entries.
4. Added responsive navigation, dashboard, account selection, import review, server paging, merchant and recurring evidence, spending patterns, budgets, annual recap and saved layout. Kept existing authentication, assistant, reflection and privacy paths.
5. Created src/components/cashronicle/ledger/ (model, workspace, parts, action hook, dashboard, charts, explorer, imports and CSS), src/services/ledger-upload.ts, workspace and session-cache tests, dashboard migration, ADR 0004 and project references.
6. Changed shell, page dispatch, route metadata, authentication layout and provider, API transport, settings, assistant context handling, ledger API, facts, styles and existing tests. See the PR file list for exact paths.
7. Migration 202612260003_dashboard.sql adds a bounded dashboard JSON object to profiles under existing owner policies. Apply to an isolated environment after P03. No hosted changes made.
8. Added exact merchant and kind filters, owner-scoped transaction history, merchant details and monthly category groups. Summary already includes velocity, reconciliation and recurring evidence. One summary avoids separate reads with different revisions.
9. No new runtime or repository test dependencies. Playwright and a temporary Chromium executable were used outside the project.
10. Local npm run check passed. 27 Vitest and 86 pytest cases, 113 total. Web lines 17.20% (613/3563), previously 6.75%. Backend statements 75%. TypeScript, lint, dependency validation, production build and synthetic seeds 7, 42, 91 passed. Disposable PostgreSQL 19 and PostgREST passed isolation, concurrent imports, corrections and pagination beyond 1,000 records. Chromium at 360, 390, 768, 1024 and 1440 CSS px showed no document overflow across the exercised views. Synthetic auth and API responses used P03 calculation code. This was separate from the database run. Built application page chunk 31.63 kB gzip, lazy import UI 2.30 kB gzip. These are chunk sizes, not total page weight.
11. Auth tokens stay in the existing provider flow. Tenant keys include owner, account, revision, dates and limit. Identity changes clear query data. Check consent before processing. Use synthetic data until hosted testing passes.
12. Retained React, TypeScript and TanStack. Use integer minor units, halt on unsafe integers and keep gross ranks distinct from adjusted expenditure. Preserve posted transfers in account cash movement.
13. No hosted Auth, MFA, destructive account deletion, physical handset or screen-reader validation. Import progress is indeterminate. Account views are single-currency. Assistant and reflection use latest-statement context separately. Alias and transfer selectors retrieve up to 200 entries. Restoration creates a new classification event and does not revert remembered aliases. Follow-up needed for exceptionally wide monetary integers, staging and accessibility.
14. Apply migrations in staging, verify two real provider test identities using synthetic statements, retry and recovery, accessibility, preference restore, partial coverage and export/deletion. Confirm deployment rollback before release.
15. Depends on P02 Auth, consent and RLS, P03 ledger and the P04 profile column. No native client or new model.
16. Branch feature/p04-intelligent-dashboard from 661d28d. [PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4). Implementation commits dd65c21, c945e79 and 018670e. Check the PR for final merge and workflow links.
17. Updated README, ledger API reference, architecture decision, screen inventory, design system, UI components, roadmap, feature matrix, project status, changelog and handoff.
18. P05 · Financial digital twin and wealth history after Master Control reviews the ledger evidence. Keep deployment gates separate.

## P03 · 26 December 2026

1. P03 · Financial transaction intelligence and canonical ledger.
2. Financial Digital Twin conversation carrying out the Master Control backend assignment.
3. Establish exact, private and repeatable statement-to-ledger publication.
4. Staged preview, per-row decisions, concurrent retry protection, correction events, paired transfers and dated account calculations.
5. Added backend/app/ledger, backend/app/api/ledger.py, backend/tests/test_ledger.py, supabase/migrations/202612260002_ledger.sql, supabase/tests/ledger.py, API guide and ADR 0003.
6. Updated upload, privacy, context and nudge adapters, legacy loader, body limits, router, export regression, CI and project records.
7. Additive P03 migration after P02. Five new owner tables, account-linked uploads and postings, restricted RPC and indexes. No hosted changes.
8. Authenticated /v1 accounts, transactions, transfers, imports, classifications and reports. Existing /upload response retained.
9. No new application dependency. Integration tests use psycopg 3.3.11 and PostgREST 13.0.7.
10. Full local check passed with 13 Vitest and 85 pytest tests. Web lines 6.75%, backend statements 75%. Lint, types, production build and seeds 7, 42, 91 passed. Disposable PostgreSQL 19 passed P02 isolation and P03 integration with simulated Auth. Concurrent local check and integration run measured preview/publication at 0.550/0.354 s for 1,000 rows and 5.528/1.968 s for 10,000. 10,001 rejected. Timings are single runs.
11. Owner access, consent withdrawal, export, erasure, concurrent retry and injected rollback exercised on synthetic data.
12. ADR 0003 documents minor units, local periods, transfer exclusion and serialized publication.
13. No hosted Auth or live UI verification. Unassigned legacy records need reconciliation. Bounded synchronous ingestion, linear history reads and heuristic recurrence. Paired transfers have no unlink API.
14. Rehearse migration and recovery on staging, test hosted limits and confirm review workflows before real data.
15. Requires P02 Auth, consent and PostgREST. P04 should use revision-scoped reads and display coverage.
16. feature/p03-financial-ledger-ingestion · [PR #3](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/3).
17. README, migration guide, API reference, ADR, status, changelog and handoff updated. Master roadmap and matrix tracked separately.
18. P04 · Trustworthy dashboard after merge verification.

## Earlier records

1. P02 · Authentication, security and financial data privacy.
2. Cybersecurity, Authentication and Data Privacy.
3. Unify identity and enforce financial data isolation.
4. Supabase PKCE, MFA, verified bearer, RLS, limited uploads, permissions and deletion.
5. Added migration, policy fixtures, privacy API, security middleware, dispatch guard, settings controls, tests and documentation.
6. Updated routes, authentication services, profile and transaction adapters, AI and upload handlers, environment templates and CI. Removed obsolete demo guard.
7. One transactional SQL migration. Ten owner-scoped tables, consent receipts, live-session checks and retention helper. No hosted database changes.
8. GET and PUT /privacy/consent, GET /privacy/export and DELETE /privacy/account. Processing requires relevant permissions.
9. No new application dependencies. PostgreSQL 16 CI service.
10. Local setup and full check passed. 13 Vitest and 52 pytest tests. Web line coverage 6.75%, backend statement coverage 74%. Production build and seeds 7, 42 and 91 passed. Separate local PostgreSQL tests used synthetic Auth tables.
11. No real financial records or live providers used. Optional processing starts disabled.
12. See docs/adr/0002-identity.md.
13. Hosted email, MFA, credentials, existing schema, proxy configuration, backup and processor deletion remain unverified.
14. Apply migration in staging, configure Auth, schedule retention, rehearse recovery and verify two hosted accounts.
15. Requires P01 and matching Supabase Auth/PostgREST configuration. P03 must retain the owner constraints.
16. feature/p02-identity-security-privacy · [PR #2 and checks](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/2).
17. README, security, migration guide, environment examples, status, changelog and ADR updated.
18. P03 statement ingestion and ledger, synthetic fixtures only until staging gates pass.
