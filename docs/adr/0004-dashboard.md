# P04 · One account revision per dashboard

Keep the protected TanStack shell. Get one full summary for the account and range. The summary includes the same velocity, recurrence and reconciliation fields as their route aliases. Check currency, scale, range, revision, group totals and balance arithmetic before rendering. Render unavailable numbers explicitly. Fail closed on amounts outside JavaScript's safe integer range. A future wire format can carry decimal strings for wider amounts.

Activity uses paginated requests. Never sum a loaded page to estimate the account. Invalidate owner data on publication and edits. Reload the account revision before requesting new reports. Restore a classification as a fresh correction so history remains inspectable. A restored classification does not rewrite a remembered alias or unlock a paired transfer.

Store presentation choices and per-account budget limits in the protected profile. Hide the separate legacy tools when their content could reveal amounts. Keep the assistant profile budget distinct from account-level limits. Existing AI tools use the most recently processed statement and remain outside dashboard calculations.

Roll out the profile migration after P03 and before exposing the web build. Check both owner and non-owner access, export, deletion, interrupted requests and cross-device preferences on staging. For rollback, revert the web build first. Keep the additive column to avoid loss of preferences. No live migration is part of this change.
