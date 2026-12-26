# Development handoff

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
