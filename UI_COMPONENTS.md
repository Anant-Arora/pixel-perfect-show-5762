# Cashronicle component audit

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

The native [component set](apps/mobile/src/ui.tsx) includes T, Title, Note, Card, Row, Stat, Btn, Field, Bar, Fade and Load. Palette controls appearance. Scope supplies the selected account, formatter, permissions, request client and refresh action. Timeline offers labelled selectable observations. Activity uses FlatList and 30 transactions plus one lookahead. Imports pages the preview in groups of 20. Gate owns connected authentication and lifecycle transitions.

## P04 · Responsive financial workspace · 26 December 2026

[PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4) · Synthetic verification only. No hosted database or production deployment.

AppShell owns active navigation, privacy mode, preference reads and lazy panels. Workspace coordinates P03 accounts, date range, revision and cache refresh. Dashboard composes metrics, reconciliations, budgets, merchant ranks, recurrence and comparison views. Trends, Heatmap and Distribution expose transaction drill-down. Explorer requests 25 rows and one lookahead. Detail loads corrections only on demand. Imports delegates multipart requests to services/ledger-upload.ts and renders 25 preview rows per page.

Use Card, Retry, Wait, Pager and useAction for shared states. The model centralises formatting, range arithmetic and report validation. Never total the loaded activity page. The original component inventory below is historical.

## Earlier records

25 December 2026 · Phase 0 · [main at 4e88183](https://github.com/Anant-Arora/pixel-perfect-show-5762/tree/4e881830d96e656f340ae0d5f417c1770645243a/) · Read-only source review

[Component directory](https://github.com/Anant-Arora/pixel-perfect-show-5762/tree/4e881830d96e656f340ae0d5f417c1770645243a/src/components/cashronicle) · [Shared controls](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/4e881830d96e656f340ae0d5f417c1770645243a/src/components/cashronicle/shared.tsx) · [Dependencies](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/4e881830d96e656f340ae0d5f417c1770645243a/package.json)

Paths below are relative to src/components/cashronicle. This inventory covers the routed product UI. An installed dependency alone does not establish usage.

| Source | Existing responsibility | Proposed test |
|---|---|---|
| auth-layout.tsx and shared.tsx | AuthLayout, AuthHeader, Field, Brand, PillButton, PillInput, StatusBadge and EmptyState | Labels, errors, disabled and submitting states, duplicate submissions |
| protected-app.tsx and app-shell.tsx | Session check, desktop and mobile links, scenario selector and logout | Direct entry, expiry, Back after logout, all seven destinations |
| home/home-screen.tsx and sibling cards | Summary, budget, goal, calendar, recurring items and quick actions | Replace fixture assumptions with contract tests for dates and amounts |
| api-pages/upload-api-page.tsx | File input, validation, upload result and guidance | Cancellation, malformed CSV, expired token and retry without duplication |
| transactions/transactions-screen.tsx, tx-chart.tsx and tx-detail.tsx | Grouped activity, filters, chart selection and detail dialog | Filter reset, labelled chart values, focus restoration, contextual Ask |
| insights/insights-screen.tsx and in-data.ts | Statistics, charts, summary, source badges and limitations | Compare totals with the ledger, including over 1,000 rows and empty periods |
| ask/ask-screen.tsx and ak-parts.tsx | History, composer, waiting and answers | Pending prompt isolation, provider failure and verified numeric claims |
| api-pages/nudge-api-page.tsx | Purchase check and result flow | Input validation, failure, reset and optional feedback |
| settings/settings-screen.tsx and st-data.ts | Profile, preferences, budget and data operations | Save failure, cancellation, partial deletion and user isolation |

**Reuse boundary.** Share generated API types, validated schemas, pure currency and date functions, fixtures and semantic colour definitions after extracting browser dependencies. Keep HTML, CSS, Radix controls and web routing on the web. Implement native controls, charts, dialogs, lists and navigation for mobile. Replace window, sessionStorage, DOM file input and clipboard calls with platform adapters.

**Test layers.** Use Vitest and Testing Library for web regressions, React Native Testing Library for proposed mobile interactions and an Android automation runner for lifecycle, document picker and navigation. Supplement automation with physical-device TalkBack and performance checks. No tests were executed in this audit.
