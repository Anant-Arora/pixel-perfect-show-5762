# P09 API for web and Android

Authenticate using a Supabase bearer token. The owner is derived from the session. Use the existing GET /v1/accounts to select an account. Dates are inclusive local bank dates. OpenAPI is generated from [the routes](../backend/app/api/routes_ai.py) and [strict contracts](../backend/app/assistant/contracts.py).

## POST /v1/ask

```json
{"account_id":"00000000-0000-0000-0000-000000000011","question":"Food spending last month","language":"en","remember":false}
```

Questions are limited to 500 characters. Language may be en, hi or hinglish. Omit for detection. Optional inputs include starts and ends together, merchant, category, reference UUID, offset, budget_minor, portfolio, payday, delay_days, salary_minor, context, remember, thread and suggest_related. Context is the prior returned plan, never an amount source except explicit assumptions. The current ledger revision must match. Salary delay requires three explicit inputs. Set portfolio only after the user opts in to including every account in the same currency for P05.

Answer contains status, answer, plan, currency, scale, coverage, facts, method, evidence, source, more, thread, elapsed_ms and tool_ms. Facts contain label, integer value, unit, detail and source. Money uses 10 to the power scale minor units per major unit. Basis points use 100 per percentage point. Units count and days are unscaled. Each financial answer is delivered atomically. Render complete responses only. On incomplete, unavailable, clarify or unsupported do not infer zero.

For search pagination increment offset by ten while more is true. For transaction references send a new search question, the original dates, context and reference. For KB1 use GET /v1/assistant/glossary/{topic}. Responses include translations ordered English, Hindi, Hinglish.

## Compatibility and privacy

POST /ask with the new payload routes to the same tool path. Old question-only clients receive a migration clarification under the previous permission gate. GET /insights and GET /v1/insights now require account_id and optionally both dates. They return the new summary envelope. Migrate clients expecting the previous unscoped analysis.

GET /v1/assistant/history returns up to 50 topic entries with offset. DELETE /v1/assistant/history?thread={uuid} removes one thread. Omitting thread removes all chat history for the authenticated owner. Require explicit UI confirmation for clearing all. Use PUT /privacy/consent with the current policy version for memory withdrawal. History writes require both a current grant and remember=true. Request P09 migration before enabling topic storage.

Handle 401 with reauthentication, 403 with consent review, 404 with account refresh, 409 with fresh scope and cleared context, 422 with corrected inputs, 429 with backoff and 503 with retry. Do not silently substitute another account or sample data.
