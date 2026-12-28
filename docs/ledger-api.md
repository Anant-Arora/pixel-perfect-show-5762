# Financial API v1

Use the Supabase bearer session and current financial consent. Send JSON except for multipart uploads. Owner comes from authentication. A successful call returns 200. Errors use a detail field. Expect 400 for malformed files, 401 for invalid sessions, 403 for consent, 404 for unavailable resources, 409 for revision or key conflicts, 413 for size and 422 for invalid parameters. Never log bodies.

## Synthetic walkthrough

1. POST /v1/accounts with the following body. The opening amount is the local start of day. Omit both opening fields when unknown. GET /v1/accounts lists accessible accounts. Use the returned UUID as A.

```json
{"label":"Current","currency":"INR","zone":"Asia/Kolkata","opening_day":"2024-02-01","opening_minor":100000}
```

2. POST /v1/accounts/A/imports/preview with multipart file and optional options text. Use this synthetic CSV and options.

```csv
Date,Merchant,Amount,Ref
2024-02-10,Uber,-120.25,synthetic-a
2024-02-29,Uber refund,20.00,synthetic-b
```

```json
{"starts":"2024-02-01","ends":"2024-02-29","key":"sample-001"}
```

3. Inspect quality, overlap, rows, revision and id I. Confirm only the intended rows. POST /v1/accounts/A/imports/I/confirm with the preview revision and an array of ambiguous source line numbers to retain. A stale preview requires repeating step 2.

```json
{"revision":0,"keep":[]}
```

4. GET /v1/accounts/A/summary?starts=2024-02-01&ends=2024-02-29&budget_minor=50000. On a fresh account expect gross 12025, refunds 2000, expenditure 10025, closing 89975, remaining budget 39975 and velocity ratio [10025,29]. All amounts are minor units. Treat wide integers losslessly.

## Inputs and review

CSV uses UTF-8 with optional BOM, comma, tab or semicolon delimiter and a header within the first 16 physical lines. Limit 5 MiB, 10,000 data records and 20,016 physical line breaks. Malformed quoting fails the file. Wrong widths, oversized cells, invalid dates, direction conflicts, currency mismatches and invalid amounts are quarantined by ending physical line. An entirely unusable file without a period fails before staging. Empty descriptions resolve to Unknown. Raw source files are not retained. Correct rejected rows at source and preview again.

Map fields with options.mapping, for example {"date":"When","amount":"Amount local","description":"Payee text"}. Other keys include debit, credit, direction, currency, reference and balance. Use either split debit/credit, signed amount, or magnitude with DR/CR. Signed negative is a debit. International and Indian grouping accepted. Set decimal_comma true for 1.234,50. Scales are 2 for INR, USD, EUR, GBP, AUD and CAD, 0 for JPY and 3 for KWD. Currency is inherited from the selected account when no row currency exists.

Use ISO dates or offset-bearing ISO timestamps. For slash dates use order DMY or MDY. Without an override infer from the first 100 physical lines of data, defaulting to DMY for ambiguous files. Numeric bank periods in a Period header must agree with supplied bounds. Supply both bounds for coverage. Otherwise dates describe observed activity only.

Ready rows post once. A repeated date, signed amount and bank reference on the account is a duplicate. In the absence of references, compare the normalized description and occurrence count with earlier postings. Repeated unreferenced purchases within a fresh file are retained. Overlapping occurrences become review rows and default to skipped_review. Check these manually. Reference reuse, changed descriptions and missing references can defeat matching. Source keys are not proof of purchase identity. Running balance warnings compare adjacent ascending rows. Review them before confirming.

## Other operations

All paths below are relative to /v1/accounts/A unless absolute. List queries accept offset and limit, default 50 and maximum 200 per page.

| Method and path | Contract |
|---|---|
| GET /imports and /imports/I | History and individual status, dispositions, reconciliation and receipt |
| POST /transactions | Local date, positive amount string, debit or credit direction, description and unique key of 8–100 characters. Reuse only for a retry. |
| GET /transactions | Optional starts, ends, category, direction and q for merchant substring. Restart pagination when revision changes. |
| PUT /transactions/T | Current account revision, category, kind and optional subcategory, merchant and remember flag. Kinds include expense, income, refund, reversal, transfer and internal. Classification edits preserve source money and record previous values. Remember applies merchant aliases to future matching debits. |
| POST /v1/transfers | Supply account_id, id, revision, peer_account, peer_id and peer_revision. Pair two distinct owned accounts with opposite equal same-currency postings. A linked pair is locked against individual edits. |
| GET /merchants and GET /v1/categories | Merchant catalogue, account aliases and category labels |
| GET /summary, /reconciliation, /velocity or /recurring | Shared report with dates starts and ends, optional budget_minor, revision, currency, import IDs and evidence. Maximum 3,660 days. |

Legacy POST /upload accepts CSV through the same publication path with an implicit Statement account, profile currency or INR and Asia/Kolkata. Conflicting overlaps require the explicit review API. Existing unassigned P02 history remains available separately. Do not import it again without reconciliation.

## P04 additions

- Transaction lists accept exact merchant and kind filters alongside q. GET /v1/accounts/A/transactions/T/history returns revision and paged previous and replacement classifications, newest first. The API omits matching hashes from history.
- Account reports also include merchant_details with purchase count, category totals and monthly gross totals plus category_months for monthly gross purchases by category. These groups use the same gross exclusions as P03.
- Dashboard preferences are saved through the authenticated profile client. Apply the P04 migration first. See [ADR 0004](adr/0004-dashboard.md).

## P05 · Twin API

GET /v1/twin/state?currency=INR&starts=2026-01-01&ends=2026-01-31 returns a single owner and currency envelope. Both dates default to the ending day, which defaults to UTC today. Supply known as an ISO timestamp with timezone to select the historical information cutoff. Omit it for current corrections. For exact replay, reuse the returned known value. Use /history, /compare, /register, /quality, /indicators or /timeline under /v1/twin for the same contract.

The response includes version, owner revision, ledger_revisions, known, positions, dated events, daily history, changes, selected period flows, indicators, quality, evidence, corrections, imports, candidate recurrences and confirmed schedules. A quality reason or null value must remain visible. Dates are account-local posting dates. Bound requests to 366 days and 50,000 selected postings per currency. The API returns 413 for a larger posting set. Split the period without double-counting boundary days.

POST /v1/twin/events accepts one revision-checked event. Use the owner revision from a fresh state, a stable entity UUID per holding and a fresh request UUID per intended change. Repeat the identical request for retries. For a valuation correction use the same entity and effective date with a new request ID. A 409 requires reviewing the latest state and identity. Example for a first manual asset on a new empty owner:

```json
{"request_id":"00000000-0000-4000-8000-000000000001","entity":"00000000-0000-4000-8000-000000000002","revision":0,"effective":"2026-01-01","kind":"asset","data":{"currency":"INR","label":"Term deposit","class_name":"fixed deposit","minor":2500000}}
```

- Kinds asset and debt use dated levels, never signed changes. Unknown valuations use null. Send archived true inside data for removal from scope.
- For account, use the ledger UUID for entity and account_id. Set class_name to current, savings or cash. The minor value is a local opening balance. Create accounts using P03.
- For reserve, choose reserved funds or emergency fund. For commitment, specify a positive amount, due day, cadence and optional until. Choose essential, discretionary or debt service. Schedules are distinct from detected candidates.
- For scope, use register complete after explicitly verifying all holdings and obligations. Reuse the entity for withdrawal. Distinct names and stable IDs are required. Different names for the same real-world asset still require owner review.

See [ADR 0005](adr/0005-twin.md), [equations](MATHEMATICAL_MODEL.md) and the typed input catalogue in backend/app/twin/model.py. P06 and P07 should consume the versioned evidence and maintain their own outputs.

## P07 · Planning API

All calls below are relative to /v1/accounts/{account_id}/planning. Use the normal session and financial permission. IDs are UUIDs. The account determines currency, precision and local day. Use unsigned integer minor amounts up to 100,000,000,000 on input. Use dates in YYYY-MM-DD form. Never submit an owner, balance or projection.

| Operation | Contract |
|---|---|
| GET | Workspace with day, revision, twin, ledger, opening, goals, recent progress and saved summaries |
| PUT | Supply day, revision and twin from GET, a fresh request UUID, resource id and action. For goal send goal with matching id. For save send name and plan with a new id. For rename send name. For delete use the saved id. |
| POST /compare | Send day, revision, twin and plan. Returns source, plan, results, calculated and stale. First result is the deterministic baseline with optional empirical risk. Includes goal feasibility, allocations via funded differences, resilience, monthly flows and opportunity costs. |
| GET /saved/{id} | Recompute from immutable inputs. Only calculation time and staleness should change. |

A minimal plan is `{"version":"p07.1","horizon":30,"alternatives":[{"name":"Unchanged"}]}`. The authoritative field definitions live in [model.py](../backend/app/planning/model.py). Up to three alternatives, sixteen events each, 731 days, 2,048 scheduled charges, 512 samples and 32 goals including archived records. Zero samples selects deterministic mode. A missing budget disables budget tests. Change a goal with the same ID, including archived=true to release its earmark. Save a modified scenario with a new ID to preserve original evidence.

Retry the identical last write using the same request UUID. A later change invalidates its revision. Refresh after 409, review validation and eligibility after 422, reduce retained data after 413. A withdrawn permission returns 403. An unowned account or missing comparison returns 404. The default global guard allows 120 requests per client IP per minute. Editors debounce changes by 500 ms.
