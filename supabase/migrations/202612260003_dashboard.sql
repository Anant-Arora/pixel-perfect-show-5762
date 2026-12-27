begin;
-- Reuse P02 profile ownership, export and deletion. Never put preferences in JWTs.
alter table public.profiles add column dashboard jsonb
 check (jsonb_typeof(dashboard) = 'object' and octet_length(dashboard::text) <= 32768);
grant insert(dashboard),update(dashboard) on public.profiles to authenticated;
commit;
