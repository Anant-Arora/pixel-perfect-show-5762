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
