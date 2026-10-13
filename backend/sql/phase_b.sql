select
  t.table_name,
  coalesce(c.relrowsecurity, false) as rls_enabled
from information_schema.tables as t
left join pg_class as c
  on c.relname = t.table_name
left join pg_namespace as n
  on n.oid = c.relnamespace
 and n.nspname = t.table_schema
where t.table_schema = 'public'
  and t.table_type = 'BASE TABLE'
order by t.table_name;


select
  table_name,
  ordinal_position,
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles',
    'uploads',
    'transactions',
    'spending_profiles',
    'nudges',
    'nudge_feedback',
    'chat_messages',
    'profile_answers',
    'processed_statement_summaries',
    'user_summaries'
  )
order by table_name, ordinal_position;



select
  tablename,
  policyname,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;


create table if not exists public.processed_statement_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  upload_id uuid references public.uploads(id) on delete cascade,
  period_start date,
  period_end date,
  months_available integer not null default 1
    check (months_available > 0),
  summary jsonb not null,
  data_quality jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);


alter table public.processed_statement_summaries
  enable row level security;

drop policy if exists "Users can select own summaries"
  on public.processed_statement_summaries;
create policy "Users can select own summaries"
  on public.processed_statement_summaries
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own summaries"
  on public.processed_statement_summaries;
create policy "Users can insert own summaries"
  on public.processed_statement_summaries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own summaries"
  on public.processed_statement_summaries;
create policy "Users can update own summaries"
  on public.processed_statement_summaries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own summaries"
  on public.processed_statement_summaries;
create policy "Users can delete own summaries"
  on public.processed_statement_summaries
  for delete to authenticated
  using ((select auth.uid()) = user_id);




alter table public.transactions
  add column if not exists transaction_type text,
  add column if not exists possible_recurring boolean not null default false,
  add column if not exists possible_unusual boolean not null default false;




select direction, count(*) as row_count
from public.transactions
group by direction
order by direction;



select
  conname,
  pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.transactions'::regclass
order by conname;



create index if not exists idx_transactions_user_txn_date
  on public.transactions (user_id, txn_date);

create index if not exists idx_uploads_user_created_at
  on public.uploads (user_id, created_at);

create index if not exists idx_nudges_user_created_at
  on public.nudges (user_id, created_at);