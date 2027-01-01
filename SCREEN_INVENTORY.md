# Cashronicle screen inventory

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

| Destination | Offline demo | Additional connected paths |
|---|---|---|
| Welcome | Synthetic onboarding | Email registration, verification, recovery, TOTP and unlock |
| Home | Period switch, budget, spending groups, calendar, recurring evidence | Account creation, date range and session budget |
| Activity | Merchant search, details and drill-downs | Manual posting, CSV preview and confirmation, history, correction, labels and journal |
| Explore | Sample twin, goals and insufficient forecast evidence | Valuations, time cutoffs, forecasts, goal edits, purchase and emergency comparisons, habits, experiments, reflection, preferences and feedback |
| Ask | Two ledger examples | P09 questions, evidence, follow-up context, glossary and optional topic history |
| Profile | Theme, accounts and exit | Preferences, consent, screen protection, biometric lock, export, deletion and logout |

## P04 · Responsive financial workspace · 26 December 2026

[PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4) · Synthetic verification only. No hosted database or production deployment.

Five entry routes remain available at /, /login, /signup, /profile-setup and /session-expired. The protected shell supports seven direct entry routes. Additional workspace views use in-page navigation.

| Route | Current behaviour |
|---|---|
| /home | Overview, period and account filters, totals, coverage and reconciliation |
| /transactions | Server-paged activity, manual posting, details, source row, corrections, history and pairing for transfer entries |
| /upload | Account creation when empty, CSV review, confirmation, retry and import history |
| /insights | Monthly and weekly comparisons, unusual days and calendar |
| /ask | Existing assistant with latest-statement context |
| /nudge | Existing purchase reflection |
| /settings | Profile, password, assistant preferences, privacy, export and deletion |

Accounts, Spending, Merchants, Recurring, Budgets, Annual recap, Privacy and Customise are in-page views. Mobile navigation exposes Overview, Transactions, Spending and More. The previous audit is archived below.

## Earlier records

25 December 2026 · Phase 0 · [main at 4e88183](https://github.com/Anant-Arora/pixel-perfect-show-5762/tree/4e881830d96e656f340ae0d5f417c1770645243a/) · Read-only source review

[Generated route tree](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/4e881830d96e656f340ae0d5f417c1770645243a/src/routeTree.gen.ts) · [Page dispatch](https://github.com/Anant-Arora/pixel-perfect-show-5762/blob/4e881830d96e656f340ae0d5f417c1770645243a/src/components/cashronicle/app-pages.tsx) · [Route sources](https://github.com/Anant-Arora/pixel-perfect-show-5762/tree/4e881830d96e656f340ae0d5f417c1770645243a/src/routes)

Five entry and session screens plus seven destinations under the protected layout. Counts exclude dialogs, loading states, redirects and error boundaries. Protection here checks an in-memory user. It does not establish API authorization.

| Route | Screen and secondary states | Data or limitation |
|---|---|---|
| / | Welcome, short loading screen, demo entry | Starts a demo or directs the user into account flows |
| /login | Sign in and password reset dialog | Fixed demo login and simulated reset |
| /signup | Account details and validation | Creates an in-memory profile. No provider registration |
| /profile-setup | Initial profile form | Demo profile service |
| /session-expired | Session recovery | Route exists. Automatic expiry handling unverified |
| /home | Greeting, summary, quick actions, purchase check, nudges, top spending, recurring payments, budget, recent activity, Ask, upcoming payments, calendar and savings goal | Financial cards import mock data. No verified connection to an import |
| /upload | CSV selection, submission, result, tips and recent uploads | Token required. No PDF import in this screen |
| /transactions | Activity list, search, categories, day/week chart, detail dialog, handoff to Ask or Nudge | Latest 1,000 rows at most from Supabase, or sample rows without a provider session. No full editing flow identified |
| /insights | Summary, category, merchant, timing, calendar, recurring and review cards, persona, facts and limitations | Local statistics use the same bounded transaction read. Separate summary request |
| /ask | Question composer, answer, history panel and contextual questions | Demo and API paths. Numerical verification remains unproven |
| /nudge | Purchase form, loading, check and result panels | API request for a purchase. No evidence this route runs the research experiment |
| /settings | Profile and password, monthly budget and goal, reminder and assistant preferences, data controls and About | Demo and Supabase paths. Export, history clearing and deletion controls require end-to-end verification |

**Other paths.** /app checks the session and redirects to /home. The root handles unknown routes and render errors. The protected layout disables SSR for its children. Profile setup sits outside that layout.

**Missing dedicated workflows.** No route identified for a digital twin, probabilistic forecast, scenario planner, consolidated wealth, subscription management, multi-goal tracking, OS notification permissions or granular behavioural consent. Existing recurring-payment cards, goal selection and reminder preferences cover parts of those needs. Verify scope against the complete feature plan when available.

**First acceptance journey.** Sign in as synthetic user A, import a CSV, reconcile Home with Activity and Insights over the same date range, inspect one debit, ask about it, sign out and switch to B. Check that no prior balance, prompt, history, file name or chart remains.
