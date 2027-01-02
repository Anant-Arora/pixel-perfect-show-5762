# Cashronicle mobile architecture

## P10 · Android first

The React Native application lives in apps/mobile. The React web application stays independent. Shared behaviour comes from authenticated FastAPI contracts, P02 Supabase identity and backend financial calculations. The mobile client checks scope, exact integer amounts, reconciliation and evidence. It never runs forecasting or simulation models.

- App owns the five tabs, nested screens, Back stack, account, period and session budget. A changed account or period remounts feature state. The selected account determines currency, precision, revision and posting zone.
- Metro resolves the adapter at build time. Demo reads isolated JSON generated from the existing Python ledger. Connected builds require HTTPS origins and a public Supabase key. No automatic fallback exists.
- Identity uses PKCE, server confirmation, active session verification, TOTP challenge and SecureStore. Biometric unlock is an additional device gate. AppState obscures connected screens. A system file picker preserves its pending selection. Screen protection defaults on.
- The session cache holds at most 12 read responses for 15 seconds in memory. Writes invalidate reads. Changing accounts and logout cancel work. History, consent, journal and exports bypass the cache. Network writes are never queued. Check the latest server state before retrying interrupted submissions.
- Ledger and Posting cover P03/P04. Planning uses P05–P07. Habits and Assistant use P08/P09 with independent permissions and server revision checks. Notification support is limited to an explicit generic local test.
- Expo native modules isolate platform integration. Future iOS work needs independent redirect, entitlement, storage, lifecycle, accessibility and device validation.

See [build and verification](apps/mobile/README.md) and [ADR 0010](docs/adr/0010-mobile.md).
