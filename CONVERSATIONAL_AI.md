# Verified conversational assistant · P09

The protected TanStack shell mounts AskApiPage. A user selects a ledger account. The browser sends a question and optional structured scope. The FastAPI module authenticates the owner, checks financial permission and account ownership, and resolves local posting days. The language layer selects a typed plan. The registry dispatches one bounded read or simulation, rechecks scope and consent and renders typed values. The client validates the response and clears turns on owner or account changes.

## Language and scope

Use English, Hindi or Hinglish, with explicit preference overriding automatic detection. Examples include “Pichle mahine food pe kitna kharch hua?”, “इस हफ्ते मेरा खर्च” and “Compare food expenses for the last three months”. Indian multipliers include k, thousand, lakh, crore and hazaar. Multi-intent support includes income and expenses together. “Explain that in Hindi” reruns the scoped calculation. “Exclude refunds” switches expenditure to gross. “What if I reduced it by 20%?” reuses the preceding category and dates.

This is a finite grammar. Unsupported phrasing can miss a filter. Check the dates, category and merchant in the returned plan. Select accounts in the UI. Separate accounts cannot be combined in ledger totals. Currency-wide P05 answers require explicit portfolio selection when multiple accounts exist. Technical method text and UI controls remain English. No conversational model is trusted to infer figures, diagnoses or product recommendations.

## Evidence and state

P03 answers use inclusive local dates, prior full calendar months, Monday weeks, rolling days including today and an April financial-year start. Default period is month to date. Salary anchors use a recorded salary credit. Declared statement coverage controls whether aggregates can appear. Transaction searches show individual records with coverage. A missing opening value blocks balance claims. Ledger changes invalidate prior plan revisions on the next request.

The browser holds up to twelve visible turns. Each request can carry one validated, user-editable plan as a filter or assumption. The server never treats it as evidence. Saved history contains topic labels and language only. Disabling local saving leaves previous topics available until explicitly cleared or consent is withdrawn. Reopening an old transcript with financial numbers is deliberately unsupported.

See [tools](TOOL_REGISTRY.md), [retrieval](RAG_ARCHITECTURE.md), [safety](AI_SAFETY.md), [wire contract](docs/assistant-api.md) and [evaluation](LLM_EVALUATION.md).
