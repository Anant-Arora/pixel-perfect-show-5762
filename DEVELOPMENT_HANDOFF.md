# Development handoff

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
