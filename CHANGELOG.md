# Changelog

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

Added a native Expo and React Native client, isolated synthetic fixtures, authenticated API integration, interactive account views, platform-backed credential storage and a signed APK workflow with offline Android smoke tests. No server schema, API or web behaviour changes.

## P09 · Verified conversational assistant · 31 December 2026

[PR #9](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/9)

Replaced latest-upload chat with validated ledger reads and typed responses. Added three-language queries, evidence previews, glossary, scenarios and optional topic history. Updated insights clients must supply account_id. Apply 202612310001_assistant.sql after P08.

## P08 · Behavioural financial intelligence · 31 December 2026

[PR #8](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/8)

Added owner-scoped optional documents, consent withdrawal cleanup, private journal, purchase labels, experiments, 28-day comparisons and replayable reminders. Replaced statement-based /nudge inputs with account and revision requirements. Prior expanded grants require fresh opt-in. Added synthetic regression checks and [migration instructions](supabase/README.md).


## P07 · Decision simulation · 28 December 2026

[PR #7](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/7) builds on P06 main 1ff5798. Synthetic checks cover goal allocation, stress tests, opportunity costs and frozen replay. [Methods and results](docs/SIMULATION_ENGINE.md) · [Examples](docs/SCENARIO_LIBRARY.md) · [Architecture](docs/adr/0007-planning.md).

The local pipeline passed with 146 backend and 37 frontend tests, 78% backend statement coverage and a production build. Hosted database rollout and individual calibration remain pending. Review P08 separately after integration. Earlier entries are historical.


## P06 · Financial forecasting · 28 December 2026

[PR #6](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/6) · Synthetic evaluation only

Added owner-scoped 7/30-day forecasting, replay, dashboard and twin panels, joint scenarios, risk diagnostics, calibrated endpoints, a compact model registry and deterministic CI replay. No database migration or new package.

## P05 · Financial twin · 27 December 2026

[PR #5](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/5) · Synthetic verification only. Apply the [P05 migration](supabase/migrations/202612270001_twin.sql) after P04 in isolated staging.

Added an owner-scoped event journal, daily cash increments, wealth and obligation records, indicators, dated evidence and the Financial twin workspace. P04 statements are unchanged. No automatic market prices or forecast models.

## P04 · Responsive financial workspace · 26 December 2026

[PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4) · Synthetic verification only. No hosted database or production deployment.

Connected signed-in pages to revisioned account facts, added responsive charts and CSV review, introduced profile-backed preferences and exposed correction history. Fixed initial-session restore races and removed partial-history calculations in Settings. Added 15 tests across the web and backend suites.

## P03 · 26 December 2026

Added account-scoped statement preview, atomic confirmation, manual entries, correction history, transfer pairing and exact reports. Requires incremental ledger migration. Existing history remains unassigned. See [API](docs/ledger-api.md).

## Earlier records

## P02 · 26 December 2026

Added Supabase identity, owner policies, versioned permissions, request safeguards, privacy controls, account erasure and PostgreSQL isolation CI. Migration required before application rollout. No production changes executed.

## P01

Established reproducible npm and Python verification, coverage and synthetic research benchmarks in PR #1.
