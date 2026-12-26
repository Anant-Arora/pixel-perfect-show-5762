# Cashronicle security boundary

Use synthetic data until a separate staging review passes. Report concerns privately to the repository owner with an opaque request reference and build SHA. Never attach credentials, statements, user identifiers or raw logs to issues.

## Identity

Configure a dedicated Supabase project with email confirmation, strong password policy, TOTP, provider abuse limits and exact redirect allowlists for /profile-setup and /login?reset=1 at the web origin. Open PKCE links in the initiating browser. Set a short access-token lifetime. Exercise expiry, global logout, offline logout, verified TOTP challenge, password reset and account deletion in staging. Offline logout clears this browser but cannot guarantee server revocation.

The browser persists the Supabase session. Protect it with a strict host CSP, trusted scripts, HTTPS and no third-party session recording. Never put the service key or Gemini key into VITE variables, git or client bundles. Use a secret store and rotate on suspected disclosure. Configure APP_ENV=production, exact CORS_ORIGINS and distinct Supabase keys. Do not reuse development origins. Use matching provider URLs and only a public publishable key in the browser.

FastAPI verifies the token with Auth and queries active_session using the same bearer. RLS also checks session ownership and MFA assurance. Browser reads and ordinary backend reads are user-scoped. Only trusted imports, derived chat/nudge records, validated feedback and identity deletion use service privileges. Never trust ownership in request JSON. All ten protected tables are listed in the migration.

## Data use

Settings → Privacy records eight independent, versioned choices. Absence, withdrawal or an old version denies processing. Financial permission gates ingestion. External AI additionally gates Gemini calls and retries. Recommendations gate purchase nudges. Behavioural permission allows feedback context. Memory permits chat storage and reuse. Withdrawal of memory deletes saved chat. Journal, notifications and research are reserved, with no processing implementation. Bump both the API and database version on material notice changes.

CSV input is limited to 5 MiB with 64 KiB multipart headroom. Other request bodies have a 32 KiB cap. Configure ingress timeouts, rate and size limits and private temporary storage. The process-local limiter uses the peer address and needs a trusted proxy and shared gateway control across replicas. Disable proxy body, query, token, SDK debug and AI prompt logging. Regex filters reduce accidental identifier transfer. They cannot anonymise arbitrary text.

JSON export covers application tables, CSV covers transactions. Confirm ownership again before displaying a completed export. Export is paginated in memory and needs a streaming successor at scale. Account deletion checks the password again and removes the Auth user, cascading active records. Existing privacy controls also clear chat or imported records independently. These controls cannot recall downloads or data already sent to external processors.

Schedule public.expire_chat(days) as a privileged maintenance task with a reviewed positive integer. No scheduler is installed by the migration. Document provider retention, backup expiry, restore suppression, exceptions, account recovery, access reviews and incident notification responsibilities before real use. Test restoration in isolation. If an incident occurs, suspend affected processing, revoke access, preserve only minimal evidence and escalate to the security and privacy owners.

## Evidence

Run npm run check and the separate PostgreSQL job in [migration instructions](supabase/README.md). Provider and Gemini tests use doubles. Hosted authentication, live grants, external transfers and disaster recovery require independent verification.
