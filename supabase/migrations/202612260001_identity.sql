begin;
create table if not exists public.profiles (
 id uuid primary key, display_name text, currency text default 'INR', monthly_budget numeric,
 main_goal text, onboarding_done boolean default false, updated_at timestamptz default now());
create table if not exists public.profile_answers (
 user_id uuid primary key, answers jsonb, updated_at timestamptz default now());
create table if not exists public.uploads (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, filename text,
 date_from date, date_to date, rows_found int, rows_accepted int, rows_rejected int,
 created_at timestamptz not null default now());
create table if not exists public.transactions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, upload_id uuid,
 txn_date date, merchant text, category text, amount numeric, direction text, dedupe_hash text,
 created_at timestamptz default now());
alter table public.transactions add column if not exists transaction_type text,
 add column if not exists possible_recurring boolean default false,
 add column if not exists possible_unusual boolean default false;
create table if not exists public.nudges (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, merchant text,
 item text, amount numeric, type text, verdict text, reason text, evidence jsonb,
 suggestion text, status text, created_at timestamptz default now());
create table if not exists public.nudge_feedback (
 id uuid primary key default gen_random_uuid(), user_id uuid not null,
 nudge_id uuid not null, feedback text, created_at timestamptz default now());
create table if not exists public.chat_messages (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, role text not null,
 content text not null, created_at timestamptz not null default now());
alter table public.chat_messages add column if not exists structured_data jsonb;
create table if not exists public.spending_profiles (
 user_id uuid primary key, data jsonb, created_at timestamptz default now());
create table if not exists public.processed_statement_summaries (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, upload_id uuid,
 period_start date, period_end date, months_available int not null default 1 check(months_available>0),
 summary jsonb not null, data_quality jsonb not null default '{}',
 created_at timestamptz not null default now(), updated_at timestamptz default now());
create table public.consent_records (
 id bigint generated always as identity primary key, user_id uuid not null,
 purpose text not null check(purpose in ('financial','external_ai','behavioural','journal',
 'recommendations','memory','research','notifications')),
 granted boolean not null, policy_version text not null, created_at timestamptz not null default clock_timestamp());
create index consent_latest on public.consent_records(user_id,purpose,id desc);
create index if not exists idx_transactions_user_txn_date on public.transactions(user_id,txn_date);
alter table public.uploads add constraint uploads_owner_key unique(user_id,id);
alter table public.nudges add constraint nudges_owner_key unique(user_id,id);
alter table public.transactions add constraint transaction_owner foreign key(user_id,upload_id)
 references public.uploads(user_id,id) on delete cascade;
alter table public.processed_statement_summaries add constraint summary_owner foreign key(user_id,upload_id)
 references public.uploads(user_id,id) on delete cascade;
alter table public.nudge_feedback add constraint feedback_owner foreign key(user_id,nudge_id)
 references public.nudges(user_id,id) on delete cascade;

-- Only inspect the caller's provider session. Never accept a client-supplied subject.
create function public.active_session() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from auth.sessions s where s.user_id=auth.uid()
   and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
 and (coalesce(auth.jwt()->>'aal','')='aal2' or not exists(
   select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified'))
$$;
revoke all on function public.active_session() from public, anon;
grant execute on function public.active_session() to authenticated;

do $$
declare t text; owner_col text; pol record;
begin
 foreach t in array array['profiles','profile_answers','uploads','transactions','nudges',
 'nudge_feedback','chat_messages','spending_profiles','processed_statement_summaries','consent_records']
 loop
  owner_col := case when t='profiles' then 'id' else 'user_id' end;
  execute format('alter table public.%I alter column %I set not null, add constraint p02_user_fk foreign key (%I) references auth.users(id) on delete cascade',t,owner_col,owner_col);
  execute format('alter table public.%I enable row level security',t);
  for pol in select policyname from pg_policies where schemaname='public' and tablename=t loop
    execute format('drop policy %I on public.%I',pol.policyname,t);
  end loop;
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to service_role',t);
  execute format('create policy owner_scope on public.%I for all to authenticated using (%I=(select auth.uid()) and (select public.active_session())) with check (%I=(select auth.uid()) and (select public.active_session()))',t,owner_col,owner_col);
 end loop;
end $$;
-- A separate restrictive policy prevents legacy column grants from authorising derived writes.
do $$
declare t text;
begin
 foreach t in array array['uploads','transactions','nudges','nudge_feedback','chat_messages',
 'spending_profiles','processed_statement_summaries','consent_records'] loop
  execute format('create policy no_insert on public.%I as restrictive for insert to authenticated with check(false)',t);
  execute format('create policy no_update on public.%I as restrictive for update to authenticated using(false)',t);
 end loop;
end $$;
grant insert(id,display_name,currency,monthly_budget,main_goal,onboarding_done,updated_at),
 update(id,display_name,currency,monthly_budget,main_goal,onboarding_done,updated_at) on public.profiles to authenticated;
grant insert(user_id,answers,updated_at),update(user_id,answers,updated_at) on public.profile_answers to authenticated;
grant delete on public.chat_messages,public.nudge_feedback,public.nudges,public.transactions,
 public.uploads,public.processed_statement_summaries,public.profile_answers,public.spending_profiles to authenticated;
grant usage on sequence public.consent_records_id_seq to service_role;

create function public.record_consent(scope text, allowed boolean, version text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.active_session() or version is distinct from '2026-12-26' then
  raise insufficient_privilege;
 end if;
 perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
 insert into public.consent_records(user_id,purpose,granted,policy_version)
 values(auth.uid(),scope,allowed,version);
 if scope='memory' and not allowed then
  delete from public.chat_messages where user_id=auth.uid();
 end if;
end $$;
revoke all on function public.record_consent(text,boolean,text) from public,anon;
grant execute on function public.record_consent(text,boolean,text) to authenticated;

create function public.expire_chat(days integer) returns void language plpgsql
security invoker set search_path='' as $$
begin
 if days is null or days<1 then raise invalid_parameter_value; end if;
 delete from public.chat_messages where created_at < now()-make_interval(days=>days);
end $$;
revoke all on function public.expire_chat(integer) from public,anon,authenticated;
grant execute on function public.expire_chat(integer) to service_role;
commit;
