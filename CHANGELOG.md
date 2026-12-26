# Changelog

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
