# P08 · Keep optional purposes separate

Reuse P02 session checks and receipts, P03 integer transactions, P05 revision cutoffs, P06 uncertainty and P07 goal allocation. Retire unscoped purchase advice. Keep authoritative amounts in deterministic code. The same ledger revision supplies the rendered evidence. A forecast interval describes the baseline alone.

Use separate bounded documents by owner, account and purpose. RLS defaults to deny. The authenticated API uses a service-only mutation function, composite ownership key, owner lock, consent watermark and random document version. Transactions against stale snapshots fail instead of replacing newer entries. Journal fields are excluded from analysis structurally. This trades simple erasure for account-level contention, bounded history and rescanning ledger rows. Move to paginated per-entry storage before increasing limits.

Replay stores the facts required by a versioned rule. Keep synthetic exploration outside production imports. Future mobile delivery requires cross-account caps, secure device storage, cancellation and another consent check at dispatch. No push tokens are collected.
