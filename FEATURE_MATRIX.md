# Product feature matrix

## P10 · Android internal testing · 1 January 2027

[PR #10](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/10)

| Capability | Implemented | Validation boundary |
|---|---|---|
| Native internal demo | Offline Android APK, sample dashboard, navigation, read-only evidence | Synthetic emulator journeys |
| Connected client | Supabase and P02–P09 API adapters | Hosted staging acceptance pending |
| Release | External signing and AAB configuration | No production signing or Play publication |
| Notifications | Explicit generic local test | No message ingestion or scheduled delivery |

## P09 · Verified conversational assistant · 31 December 2026

[PR #9](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/9)

| Capability | Implementation | Limit |
|---|---|---|
| Multilingual Ask | English, Hindi, Hinglish and account-local periods | Finite grammar |
| Financial evidence | P03 ledger, P05 twin, P06 forecast, P07 projections, P08 reflection | Coverage, horizon and consent gates |
| User memory | Transient context and optional topic history | No saved transcripts |
| Education | Versioned glossary and optional related topic | No live provider evaluation |

## P08 · Behavioural financial intelligence · 31 December 2026

[PR #8](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/8)

| Capability | Evidence |
|---|---|
| Account purchase timing and goals | P03 + P05–P07 snapshots, 30-day branches and separate baseline uncertainty |
| Optional habits, experiments, intent labels and journal | Authenticated Reflection tabs with separate P02 grants, export and erasure |
| Reminder history | Deterministic in-app eligibility, silence and replay |
| Contextual learning | Offline synthetic only. No live targeting or push transport |


## P07 · Decision simulation · 28 December 2026

[PR #7](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/7) builds on P06 main 1ff5798. Synthetic checks cover goal allocation, stress tests, opportunity costs and frozen replay. [Methods and results](docs/SIMULATION_ENGINE.md) · [Examples](docs/SCENARIO_LIBRARY.md) · [Architecture](docs/adr/0007-planning.md).

The local pipeline passed with 146 backend and 37 frontend tests, 78% backend statement coverage and a production build. Hosted database rollout and individual calibration remain pending. Review P08 separately after integration. Earlier entries are historical.


## P06 · Financial forecasting · 28 December 2026

[PR #6](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/6) · Synthetic evaluation only

F01 uses the P05 journal. F02 now has per-account INR endpoint intervals and exploratory path frequencies. Other currencies and external validation remain open.

## P04 · Responsive financial workspace · 26 December 2026

[PR #4](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/4) · Synthetic verification only. No hosted database or production deployment.

Web evidence supplements P03. Partial marks remaining product validation or broader capability. No hosted release claim.

## Earlier records

## 26 December 2026 · P03 merged · synthetic verification passed

[PR #3](https://github.com/Anant-Arora/pixel-perfect-show-5762/pull/3) · [PR CI](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51971090304) · [main 661d28dfba123f1b0093364120ad7ae9e17261c5](https://github.com/Anant-Arora/pixel-perfect-show-5762/commit/661d28dfba123f1b0093364120ad7ae9e17261c5) · [main CI](https://github.com/Anant-Arora/pixel-perfect-show-5762/actions/runs/51971337789)

P03 backend evidence updates F04, F05, F16, F19, F20 and F25. Full product gates remain open until the corresponding app journeys pass.

25 December 2026 · Original planning order recovered from conversation history. Labels condensed. Phase assignments and verification targets are proposed. Evidence paths refer to the [pinned baseline](PROJECT_STATUS.md).

**Partial** means a relevant subset exists. **Missing** means a named core capability was not located in the inspected tree. **Proposed** means deferred scope with no verified implementation. Neither implies anything about private work elsewhere. No full product feature has passed its end-to-end gate.

| ID | Capability | Status | Evidence or gap and next proof | Phase |
|---|---|---|---|---|
| F01 | Personal financial digital twin | Implemented | P05 event replay and dated anchors | 05 |
| F02 | Probabilistic forecasting | Partial | P06 tested INR projections and uncertainty. External validation pending | 06 |
| F03 | Financial decision simulator | Implemented | Immutable branches and saved replay tested synthetically | 07 |
| F04 | Spending velocity | Partial | Covered daily pace and spending chart. Validate sparse periods in staging | 04 |
| F05 | Merchant recognition | Partial | Alias, fuzzy and unknown handling plus owner corrections tested. Validate merchant accuracy on consented examples | 03 |
| F06 | Financial behaviour profiling | Proposed | Require explicit, reversible enrolment and transparent descriptive features | 08 |
| F07 | Emotional spending journal | Proposed | Test private optional self-reports and deletion | 08 |
| F08 | Planned and unplanned purchases | Proposed | A purchase prompt supplies no ground truth. Test user labels and abstention | 08 |
| F09 | Financial well-being assessment | Proposed | Review rubric and limits before use. No clinical labels | 08 |
| F10 | Personalised behavioural experiments | Proposed | Require protocol, stop control and opt-out evidence | 08 |
| F11 | Cashronicle AI assistant | Partial | routes_ai.py and chat_service.py. Recompute each numeric claim | 09 |
| F12 | Goal-based planning | Implemented | Account earmarks and constrained schedules tested synthetically | 07 |
| F13 | Explainable AI with evidence | Partial | explanations.py, experiment.py and validation.py. Link user-visible claims to inputs | 09 |
| F14 | Long-term AI memory | Partial | chat_messages writes and recent context. Verify consent, expiry and forgetting | 09 |
| F15 | Proactive intelligence | Partial | routes_nudge.py handles requests. Kit tests suppression separately. Prove production scheduling and caps | 08 |
| F16 | Universal statement intelligence | Partial | Synthetic CSV layouts, quarantine, manual entry and atomic publication tested. PDF and sync deferred | 03 |
| F17 | Automatic bank synchronisation | Proposed | No connector verified. Require consent, revocation and idempotent sandbox sync | 11 |
| F18 | Unified wealth dashboard | Missing | Mock home and statement totals lack assets and liabilities. Reconcile net worth | 05 |
| F19 | Subscription and recurring payments | Partial | Candidate schedule, evidence and price change. User confirmation remains separate | 04 |
| F20 | Anomaly and duplicate detection | Partial | Concurrent retries, references, multiplicity and ambiguous review tested. Anomaly work remains separate | 03 |
| F21 | Financial time machine | Proposed | Reconstruct historical snapshots without later records | 05 |
| F22 | Lifestyle inflation detection | Proposed | Compare like periods and handle missing months | 06 |
| F23 | Financial calendar | Partial | Activity heatmap and candidate dates implemented. Verify accessibility | 04 |
| F24 | Financial resilience simulation | Implemented | Income interruptions, reserve and deficit checks tested synthetically | 07 |
| F25 | Spending pattern discovery | Partial | Monthly, weekly and category comparisons. Validate longer histories | 04 |
| F26 | Annual recap | Partial | Recorded-year totals, groups and incomplete-year warning. Verify provider data | 04 |
| F27 | Opportunity cost visualiser | Implemented | Paired cost, liquidity and completion comparisons tested synthetically | 07 |
| F28 | User correction learning | Partial | Classification history and restore as a new event. No trained model | 04 |
| F29 | Financial knowledge graph | Proposed | Justify graph use with traceable entity links and removal tests | 11 |
| F30 | Model confidence dashboard | Proposed | Expose validated uncertainty and insufficient-data states | 06 |
| F31 | Privacy-preserving learning | Proposed | Sanitisation alone does not demonstrate private training. Require a reviewed privacy evaluation | 11 |
| F32 | Financial document assistant | Proposed | Test source references and refusal on unreadable documents | 11 |
| F33 | Multilingual intelligence | Proposed | Verify language parity and currency formatting on reference prompts | 11 |
| F34 | Offline intelligence | Proposed | Demonstrate scoped offline reads and purge on logout | 10 |
| F35 | Adaptive dashboard | Partial | Profile-backed order, visibility, period, currency notation and reset. Verify across devices | 04 |

## Baseline totals and supporting components

35 features · 12 partial · 4 missing · 19 proposed · 0 verified complete. These counts describe scope, not percentage of engineering effort. Supporting components below are outside the denominator.

| Component | Evidence state | Limitation |
|---|---|---|
| Median and MAD debit counters | Implemented and locally tested | Two unit tests, no live service assurance |
| Synthetic Isolation Forest comparison | Implemented and reproduced | Offline only |
| Root route matching | Implemented and locally tested | No rendered navigation assurance |
| Authentication, profile, feedback | Code present in src/services, backend/app/api and protected route | Live lifecycle and isolation unverified |
| Statement processing | Local 32-row result | Stale smoke test and no verified persistence |
| LinUCB research decisions | Implemented and tested in separate saved kit | No integration on main. Confirm submitted version and add record count assertion |
| Android, iOS, release operations | Missing from main | Separate platform gates |

Update a row only with an evidence reference, date and tested scope. A phase may release a smaller documented subset while broader features stay partial. Record exclusions in PROJECT_STATUS.md.
