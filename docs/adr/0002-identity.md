# P02 · One verified subject

Accepted for the P02 implementation. Use Supabase Auth as the identity authority. The browser session projection supports rendering only. Bind database access to the same bearer and enforce active session and owner checks in PostgreSQL. This adds a provider and database check per authenticated request. It avoids trusting a cached subject after logout.

Keep derived writes behind the server. Retain owner-scoped profile editing and deletion of personal rows. Record purpose decisions append-only with a server timestamp and version. Require the current decision before model dispatch. Keep demonstration state in an explicitly isolated development mode.

P03 must preserve owner-linked upload keys and consent checks when replacing sequential batch writes with atomic, retry-safe imports. Hosted Auth compatibility and live database policy checks remain staging responsibilities.
