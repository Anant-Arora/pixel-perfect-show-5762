# Financial tools · P09

[REGISTRY](backend/app/assistant/engine.py) is generated from the closed Intent type. All calls accept a validated Plan and return Answer. User identifiers come solely from the bearer session. Financial consent is mandatory. Each call handles one account except explicit P05 portfolios. P03 supports INR, USD, EUR, GBP, CAD, AUD, JPY and KWD using the ledger scale. P06 is INR only.

| Intent | Method and evidence |
|---|---|
| summary, income, spend, savings, refunds, cashflow | Reconcile all eligible P03 records and compare signed sum with net, income minus net spending with savings and gross less refunds with spending. Retain transfer effects in cash flow. Opening anchor and coverage required for closing balance. |
| search | Up to ten signed entries with ID, date and merchant. Exact reference, category and merchant filters. |
| merchant, category | Top ten gross purchase groups. Refunded purchases remain in gross. |
| budget, velocity | P08 budget_left checked against P03 net spending. Dashboard limit or explicit input is an assumption. Velocity is spending divided by covered days. |
| recurring | P03 cadence candidates from three or more occurrences. No assertion that a contract remains active. |
| compare | Compare last two windows, display monthly values and leading gross merchant changes. Basis points equal rounded change times 10,000 divided by positive prior value. Partial current months use matching elapsed days where available. Contributions do not imply cause. |
| wealth, liquidity, assets, history, reserve | P05 twin revision and known timestamp. First and last close changes, whole runway days or essential-expense months. Missing anchors or coverage block answers. |
| forecast | P06 version and revision. Ordered low, median and high bands. Only evaluated 7 and 30 day horizons, at least 90 days and 24 postings, with additional release checks. Conditional overrun frequency requires a supported budget window. |
| goals, delay | P07 plan generation and twin. Current goal progress or up to 24 months on recorded cash and planned contributions. Salary delay compares 30-day closes with an explicit monthly amount, upcoming payday and one delay. |
| purchase | P08 reflection checks available funds less purchase and P07 closing balances for two purchase dates. |
| scenario | Input-only constant monthly contributions through 120 months or integer percent reduction on observed spending. No assumed returns. |
| habits | Additional behavioural consent. P08 version and epoch, positive saving weeks among complete weeks. No journal. |
| education | KB1 approved topic reference. Additional external consent only for optional related topic. |

Every result contains account, currency, scale, current ledger revision and coverage. Preview references are bounded samples, not the complete calculation set. At most 366 selected days, twelve comparison windows, 50,000 records per ledger source and 12 seconds checked during scans and before delivery. Blocking service calls may outlive that check. Reject unsafe integer magnitudes. Missing facts produce incomplete or unavailable. Invalid scope or permissions return HTTP errors as documented in [the API](docs/assistant-api.md).
