# P09 · Synthetic evaluation, 31 December 2026

Run python backend/assistant_benchmark.py in the locked backend environment. The benchmark is separate from application code. No model was trained. The ledger contains 1,100 synthetic records. A fixed clock in Kolkata and manually labelled inclusive dates allow independent integer formulas for every expected value. Authentication and database retrieval are doubled here. PostgreSQL isolation runs separately.

Each language has ten templates across ten calendar scopes, seven clarification cases, three refused requests and two additional follow-up assertions. These are 330 single-turn fixtures and six scored follow-ups. The follow-ups reuse existing seed questions. They are correlated templates, not 336 independent human utterances.

| Language | Intent / tool / scope / value / evidence | Clarify | Refuse | Follow-up | Median / p95 ms | Tool median ms |
|---|---|---|---|---|---|---|
| English | 100/100 each | 7/7 | 3/3 | 2/2 | 1.295 / 6.691 | 0.932 |
| Hindi | 100/100 each | 7/7 | 3/3 | 2/2 | 1.267 / 6.236 | 0.933 |
| Hinglish | 100/100 each | 7/7 | 3/3 | 2/2 | 1.144 / 7.013 | 0.877 |

The first pass scored 90/100 Hinglish financial cases. The parser clarified “beeta kal” even though the qualifier resolved the day. The fix preserves clarification for bare “kal”. The display checker was corrected to distinguish transaction counts from currency. Treat the final run as regression evidence after development, not a blind estimate. No unsupported figures appeared in the 300 ledger cases. All 100 parallel sets matched on intent, values and evidence. Scope means date pair and category. Selection means expected intent, P03 source and successful execution. Evidence checks compare sampled IDs and revision. The benchmark does not score every adapter, translation fluency or free-form ambiguity. Latency excludes network, browser, live auth and database I/O.

Additional pytest cases cover simulated outages, missing history, invalid bands, consent withdrawal, account changes, cutoffs, amounts and scenario execution. P05–08 adapters use controlled responses in unit tests. P07 projection tests also execute the real calculator with a synthetic source. Hosted isolation compares a P09 answer with a real PostgreSQL-backed P03 summary. Neither a live provider nor human-language study was run. Core queries made zero external model calls. Select a future model only after a separate blind multilingual trial.
