# P06 · Keep prediction and ledger evidence separate

Use existing FastAPI and the P05 RLS-protected information cutoff. No new forecast tables, background model fitting or third-party financial processing. A future P07 consumer can use the versioned forecast and scenario metadata without posting predictions to the ledger. Preserve the complete assumption set in any later persisted simulation.

Reconstruct prior estimates from the journal on demand. This avoids duplicating financial records and avoids stale server-side caches. The cost is a new replay per request and no durable archive of outputs from retired models. The application exposes the account, dates, ledger and twin revisions and model version. Keep comparison of daily empirical paths separate from the endpoint release gates. Use compact JSON and reviewed digest updates instead of executable serialized objects.
