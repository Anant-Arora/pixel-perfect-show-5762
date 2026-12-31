# P08 API · authenticated FastAPI

Prefix /v1/accounts/{account_id}/behaviour. Use a verified bearer session. Owner comes from the session. IDs are UUIDs. Money is integer minor units for this account. Dates are ISO local posting dates. Use UTC offsets for instants. All private responses use no-store. Never put journal text in URLs.

| Operation | Contract |
|---|---|
| POST /reflection | amount, category, day, revision, optional budget and transient context. Today through day 23. Returns baseline, purchase and seven-day delay, forecast band when available, reserve, upcoming obligations, goal gaps, ledger and twin metadata. POST /nudge now requires account_id query and the same payload. Older unscoped inputs fail closed. |
| GET /summary | Optional small and budget in minor units. Returns evidence, windows, labels, earlier votes, experiment comparisons and source revisions. |
| GET /purchases | scope journal or behavioural, offset in pages of 50 rows. Only posted expenses. |
| PUT /labels/{transaction} | intent unknown, planned, unplanned or recurring. need unknown, essential or discretionary. |
| GET /journal and PUT /journal/{transaction} | Separate label values plus optional feeling, context, satisfaction 1–5, notes, again boolean or null. One entry per purchase. |
| PUT /experiments/{id} | objective, start, end, metric, target, optional category, small limit or goal UUID, state active, paused or cancelled. Up to 24 per account. |
| DELETE /labels/{transaction}, /journal/{transaction}, /experiments/{id} | Idempotently remove one item. |
| GET or PUT /preferences | enabled, zone, quiet_start and quiet_end hours, rolling daily and weekly caps, cooldown_hours, paused_until, topics, optional budget and small limit. PUT replaces settings. |
| POST /decisions/{event} | A stable opportunity UUID. No client facts. Duplicate returns silence. |
| GET /decisions | Newest first, with verified replay flag, reasons and evidence. |
| POST /decisions/{event}/feedback | event helpful, irrelevant, dismissed or snooze. First event wins. |
| GET /export | scope journal, behavioural or recommendations. Separate owner-authorised JSON. |
| DELETE prefix | Erase all P08 documents for the account without deleting ledger postings. |

GET /privacy/consent?include_adaptive=true and PUT /privacy/consent use P02 receipt versioning. On 403 review permissions, on 409 refresh the source before retrying, on 413 export and reduce retained data. Never replay stale mutations automatically. New clients must keep journal payloads out of assistant context, crash logs and analytics.
