# P02 schema deployment

The versioned migration targets Supabase PostgreSQL. It assumes UUID owners, UUID uploads and nudges, auth.uid(), auth.jwt(), auth.sessions with not_after, auth.mfa_factors and standard Supabase roles. Check those interfaces before applying. The historical backend/sql/phase_b.sql is reference material and must not be reapplied over P02.

1. Take a restorable schema, grants, policies and data snapshot. Rehearse restoration on a separate instance. Inventory custom grants, views, functions, storage buckets, indexes, extra tables and existing Auth triggers. Compare existing table columns with the migration. CREATE TABLE IF NOT EXISTS does not repair divergent definitions.
2. In a staging clone, validate owner UUIDs, parent links and nullability. Resolve mismatches explicitly. The migration replaces policies on its listed tables, restricts grants and adds validated foreign keys. It does not delete existing rows. Check legacy column-level grants and custom roles separately. Never run test fixtures against a hosted project.
3. Apply once using the Supabase migration runner or psql with ON_ERROR_STOP=1 and the versioned SQL file under migrations. Apply before enabling new clients. Confirm provider grants and compare row counts. Test with two staging identities and no real statements, including loss of session, TOTP, profile upserts, withdrawal and export. Verify deletion only on disposable accounts.
4. Set retention externally, for example a daily scheduled select public.expire_chat(30) after approval of that period. Do not expose this function to clients.

## Local policy suite

Use a fresh empty standalone PostgreSQL database as its administrator. Run from repository root. The fixture defines synthetic roles and Auth tables and is incompatible with a real Supabase installation.

```sh
for file in supabase/tests/provider.sql supabase/migrations/*.sql supabase/tests/isolation.sql; do
  psql -X -v ON_ERROR_STOP=1 -d cashronicle_disposable -f "$file" || exit 1
done
```

The suite performs genuine database operations under restricted roles with simulated provider claims. Use an ephemeral cluster because roles are cluster-wide. CI uses a PostgreSQL 16 service.

## Recovery

An error before commit rolls back the migration transaction. After commit, disable application writes, retain the affected instance, restore the verified pre-change snapshot into an isolated target and reconcile subsequent authorised writes and erasures. Validate policies and account isolation before cutover. Prefer a forward repair if a snapshot rollback would revive deleted data or remove consent history. Never disable RLS or restore the legacy demo gate to resume service.

## P03 · Ledger upgrade

Rehearse 202612260002_ledger.sql once after 202612260001_identity.sql. Inventory existing transaction columns and any global dedupe uniqueness constraint that might block legitimate equal purchases. Compare legacy identifiers, counts, sums and role grants before and after. The new account links are nullable for existing uploads and postings. No historical rows are reclassified automatically. Verify restricted RPC access, owner isolation, consent withdrawal, delete cascades and export. Reload PostgREST schema before deploying the API. Never run the legacy phase_b.sql.

The isolation CI job also runs supabase/tests/ledger.py against a disposable local database and checksum-pinned PostgREST. It installs a temporary failing trigger and deletes synthetic identities. Never run this test on a shared or hosted database. Use the ephemeral CI setup. Keep writes disabled during recovery and follow the restoration procedure above.

## P05 · Temporal state

Apply 202612270001_twin.sql after the P04 profile migration, in a maintenance window with application writes paused. Back up and rehearse in isolation first. The migration adds two owner tables, revision and publication triggers, and restricted read/write functions. Existing posted amounts and P02 policies stay intact. It seeds one baseline revision per existing account and one cash increment per posted day and import. Compare the signed transaction sum to the sum of twin_days.delta per account and upload before exposing the API. Check missing parents, precision, consent withdrawal, MFA, user export and cascade erasure with synthetic identities.

Allow time for the initial grouping and locks. The baseline cannot reconstruct earlier information availability. If rollback is needed, disable twin routes, revert the app first and retain the journal and triggers to avoid losing observations. Do not drop manual balances or restore an older backup over new data. Test a forward repair or reconcile authorised changes and erasures in an isolated restore. The existing disposable isolation CI job now runs P05 through supabase/tests/ledger.py.

## P07 · Account plans

Apply 202612280001_planning.sql after the P05 journal, before serving planning routes. Rehearse on an isolated database with synthetic users. The additive account_plans table has a unique account key, composite owner reference, owner index and session-gated read policy. Clients cannot update it directly. The service-only plan_commit validates current consent, owner, twin vintage and document revision under the shared advisory lock. A conflicting edit must reload. No trigger writes to the financial journal.

One bounded document contains up to 12 saved comparisons, 32 goals and the last 128 goal edits. The serialized document limit is 1,500,000 bytes. Saved snapshots include aggregate daily evidence only for empirical runs. Deleting a comparison removes its embedded snapshot. Archiving a goal releases its allocation while retaining history. Account deletion cascades. Privacy export includes account_plans even after consent withdrawal. Apply the approved external backup retention policy separately.

Verify isolation, concurrent updates, replay after correction, export and deletion with supabase/tests/ledger.py. To roll back the application, disable planning clients and routes and retain the table under its restricted grants. Never drop saved plans as an application rollback.

## P08 · Optional behaviour

Apply 202612300001_behaviour.sql after planning in staging first. Review existing consent constraint names and tell users earlier optional grants will be reset for expanded purposes. The service role alone may call habit_access. Never distribute its key. Verify journal denial, withdrawal, export, erased rows and concurrent conflicts using disposable identities. CI runs tests/habits.sql and tests/ledger.py against ephemeral PostgreSQL and PostgREST. Never run those fixtures against hosted accounts.

History older than 30 days is pruned when the recommendation document is accessed. For inactive accounts, schedule a daily privileged SELECT public.expire_habit_decisions() before release. Inspect retention in backups. Keep P08 disabled if that job has not been provisioned. Revert by disabling the workspace and its API while retaining the schema, receipt history and deletion trigger. Do not reinstate withdrawn grants.
