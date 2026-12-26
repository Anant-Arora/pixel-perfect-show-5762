begin;
create table public.ledger_accounts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
 label text not null check(length(label) between 1 and 64), currency text not null check(currency ~ '^[A-Z]{3}$'),
 scale smallint not null check(scale between 0 and 3), zone text not null,
 opening_minor bigint, opening_day date, revision bigint not null default 0,
 check((opening_day is null)=(opening_minor is null)), unique(user_id,id), unique(user_id,label)
);
create table public.ledger_imports (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, account_id uuid not null,
 file_hash text, source text not null check(source in ('manual','csv')), digest text not null,
 state text not null default 'preview' check(state in ('preview','published')),
 created_at timestamptz not null default now(), revision bigint not null,
 starts date not null, ends date not null check(ends>=starts), declared boolean not null,
 overlap boolean not null, rows jsonb not null check(jsonb_array_length(rows) between 1 and 10000),
 receipt jsonb, unique(user_id,account_id,id), unique(account_id,digest),
 foreign key(user_id,account_id) references public.ledger_accounts(user_id,id) on delete cascade
);
create table public.ledger_keys (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, account_id uuid not null,
 request_key text not null, import_id uuid not null, unique(account_id,request_key),
 foreign key(user_id,account_id,import_id) references public.ledger_imports(user_id,account_id,id) on delete cascade
);
alter table public.uploads add column account_id uuid,
 add unique(user_id,account_id,id),
 add foreign key(user_id,account_id,id) references public.ledger_imports(user_id,account_id,id) on delete cascade;
alter table public.transactions add column account_id uuid, add column minor bigint,
 add column source_row integer, add column classification jsonb, add column revision bigint,
 add column subcategory text, add column reference_hash text,
 add unique(user_id,account_id,id),
 add foreign key(user_id,account_id,upload_id) references public.uploads(user_id,account_id,id) on delete cascade,
 add constraint canonical_posting check(account_id is null or
 (minor is not null and minor>0 and upload_id is not null and txn_date is not null and
 direction is not null and direction in ('credit','debit') and dedupe_hash is not null and source_row is not null));
create unique index ledger_source on public.transactions(upload_id,source_row) where account_id is not null;
create index ledger_fingerprint on public.transactions(account_id,dedupe_hash);
create index ledger_dates on public.transactions(user_id,account_id,txn_date,id);
create index ledger_merchants on public.transactions(account_id,merchant,txn_date);
create unique index ledger_csv_once on public.ledger_imports(account_id,file_hash) where state='published';
create index ledger_history on public.ledger_imports(user_id,account_id,created_at);
create table public.ledger_corrections (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, account_id uuid not null,
 transaction_id uuid not null, revision bigint not null, previous jsonb not null, replacement jsonb not null,
 created_at timestamptz not null default now(),
 foreign key(user_id,account_id,transaction_id) references public.transactions(user_id,account_id,id) on delete cascade
);
create table public.ledger_aliases (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, account_id uuid not null,
 alias_hash text not null, merchant text not null, category text not null,
 unique(account_id,alias_hash),
 foreign key(user_id,account_id) references public.ledger_accounts(user_id,id) on delete cascade
);
do $$
declare t text;
begin
 foreach t in array array['ledger_accounts','ledger_imports','ledger_keys','ledger_corrections','ledger_aliases'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public, anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to service_role',t);
  execute format('create policy owner_read on public.%I for select to authenticated using
    (user_id=(select auth.uid()) and (select public.active_session()))',t);
 end loop;
end $$;
-- P02 allows deleting legacy rows. Canonical history changes only through the ledger.
create policy keep_postings on public.transactions as restrictive for delete to authenticated using(account_id is null);
create policy keep_imports on public.uploads as restrictive for delete to authenticated using(account_id is null);

-- Callable only by the API after bearer/session verification. Serialize with record_consent.
create function public.ledger_write(subject uuid, operation text, payload jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare
 a ledger_accounts%rowtype; i ledger_imports%rowtype; t transactions%rowtype;
 aid uuid := (payload->>'account_id')::uuid; iid uuid := (payload->>'import_id')::uuid;
 key_id uuid; staged jsonb; accepted int; found_rows int; summary_id uuid;
 outcome jsonb; before_edit jsonb; replacement jsonb; factor numeric;
begin
 perform pg_advisory_xact_lock(hashtext(subject::text));
 if (select granted and policy_version='2026-12-26' from consent_records
     where user_id=subject and purpose='financial' order by id desc limit 1) is not true then
  return '{"error":403}';
 end if;
 if operation in ('account','default') then
  insert into ledger_accounts(user_id,label,currency,scale,zone,opening_day,opening_minor)
  values(subject,payload->>'label',payload->>'currency',(payload->>'scale')::smallint,
    payload->>'zone',(payload->>'opening_day')::date,(payload->>'opening_minor')::bigint)
  on conflict(user_id,label) do nothing returning * into a;
  if not found and operation='default' then
   select * into a from ledger_accounts where user_id=subject and label=payload->>'label'
     and currency=payload->>'currency';
  end if;
  if a.id is null then return '{"error":409}'; end if;
  return to_jsonb(a)-'user_id';
 end if;
 select * into a from ledger_accounts where id=aid and user_id=subject for update;
 if not found then return '{"error":404}'; end if;
 if operation='pair' then
  -- Both legs are explicit, owner-bound, opposite, equal and in the same currency.
  -- Reuse correction history. If the second update fails, roll back both.
  select * into t from transactions where account_id=aid and id=(payload->>'id')::uuid;
  if not found or not exists(
    select from transactions peer join ledger_accounts b on peer.account_id=b.id
    where b.user_id=subject and b.id<>aid and b.id=(payload->>'peer_account')::uuid
      and peer.id=(payload->>'peer_id')::uuid and peer.direction<>t.direction
      and b.currency=a.currency and b.scale=a.scale and peer.minor=t.minor
      and b.revision=(payload->>'peer_revision')::bigint
      and peer.classification->>'pair' is null and t.classification->>'pair' is null)
    or a.revision<>(payload->>'revision')::bigint then return '{"error":409}'; end if;
  replacement:=jsonb_build_object('kind','internal','category','Financial transfers','pair',gen_random_uuid());
  outcome:=ledger_write(subject,'correct',replacement||jsonb_build_object(
    'account_id',aid,'id',t.id,'revision',a.revision));
  if outcome ? 'error' then return outcome; end if;
  before_edit:=ledger_write(subject,'correct',replacement||jsonb_build_object(
    'account_id',payload->>'peer_account','id',payload->>'peer_id','revision',payload->>'peer_revision'));
  if before_edit ? 'error' then raise exception 'transfer conflict'; end if;
  return outcome||jsonb_build_object('peer_revision',before_edit->'revision','pair',replacement->'pair');
 end if;
 if operation='correct' then
  select * into t from transactions where user_id=subject and account_id=aid and id=(payload->>'id')::uuid;
  if not found then return '{"error":404}'; end if;
  if a.revision is distinct from (payload->>'revision')::bigint then return '{"error":409}'; end if;
  if t.classification->>'pair' is not null then return '{"error":409}'; end if;
  before_edit := jsonb_build_object('merchant',t.merchant,'category',t.category,'subcategory',t.subcategory,
     'kind',t.transaction_type,'classification',t.classification);
  replacement := payload-'account_id'-'id'-'revision';
  update ledger_accounts set revision=revision+1 where id=aid returning * into a;
  insert into ledger_corrections(user_id,account_id,transaction_id,revision,previous,replacement)
    values(subject,aid,t.id,a.revision,before_edit,replacement);
  update transactions set merchant=coalesce(payload->>'merchant',merchant),category=payload->>'category',
    subcategory=payload->>'subcategory',transaction_type=payload->>'kind',revision=a.revision,
    classification=jsonb_build_object('source','user','version',1,'alias',classification->>'alias','pair',payload->>'pair')
    where id=t.id;
  if (payload->>'remember')::boolean and t.classification->>'alias' is not null then
   insert into ledger_aliases(user_id,account_id,alias_hash,merchant,category)
   values(subject,aid,t.classification->>'alias',payload->>'merchant',payload->>'category')
   on conflict(account_id,alias_hash) do update set merchant=excluded.merchant,category=excluded.category;
  end if;
  return jsonb_build_object('revision',a.revision);
 end if;
 if operation='stage' then
  if (payload->>'revision')::bigint is distinct from a.revision then
   -- Allow a concurrent retry to recover a committed receipt.
   if not exists(select from ledger_imports where account_id=aid and state='published'
        and digest=payload->>'digest') then return '{"error":409}'; end if;
  end if;
  if exists(select from ledger_imports where account_id=aid and state='published'
       and file_hash=payload->>'file_hash' and digest<>payload->>'digest') then return '{"error":409}'; end if;
  select import_id into key_id from ledger_keys where account_id=aid and request_key=payload->>'key';
  select * into i from ledger_imports where account_id=aid and digest=payload->>'digest';
  if key_id is not null and key_id is distinct from i.id then return '{"error":409}'; end if;
  if i.id is null or (i.state='preview' and a.revision<>i.revision) then
   -- Distinguish referenced duplicates from ambiguous repeats without references.
   with incoming as (
    select r, n, row_number() over(partition by r->>'fingerprint' order by n) as occurrence
    from jsonb_array_elements(payload->'rows') with ordinality as x(r,n)
   ), prior as (
    select dedupe_hash,count(*) as qty from transactions where account_id=aid group by dedupe_hash
   )
   select jsonb_agg(r || jsonb_build_object('status',case
     when r ? 'error' then 'quarantine'
     when r->>'reference' is not null and (qty>0 or occurrence>1) then 'duplicate'
     when occurrence<=qty then 'review' else 'ready' end) order by n)
    into staged from incoming left join prior on dedupe_hash=r->>'fingerprint';
   insert into ledger_imports(user_id,account_id,file_hash,source,digest,revision,starts,ends,declared,overlap,rows)
    values(subject,aid,payload->>'file_hash',payload->>'source',payload->>'digest',a.revision,(payload->>'starts')::date,
     (payload->>'ends')::date,(payload->>'declared')::boolean,
     exists(select from ledger_imports where account_id=aid and state='published'
       and starts<=(payload->>'ends')::date and ends>=(payload->>'starts')::date),staged)
    on conflict(account_id,digest) do update set revision=excluded.revision,rows=excluded.rows,
      overlap=excluded.overlap returning * into i;
  end if;
  insert into ledger_keys(user_id,account_id,request_key,import_id)
   values(subject,aid,payload->>'key',i.id) on conflict do nothing;
  return to_jsonb(i)-'user_id';
 end if;
 if operation<>'confirm' then return '{"error":400}'; end if;
 select * into i from ledger_imports where id=iid and account_id=aid;
 if not found then return '{"error":404}'; end if;
 if i.state='published' then return i.receipt; end if;
 if a.revision<>i.revision or i.revision is distinct from (payload->>'revision')::bigint then
  return '{"error":409}';
 end if;
 select jsonb_agg(case when r->>'status'='review' and (payload->'keep') @> jsonb_build_array(r->'line')
      then r || '{"status":"accepted"}'::jsonb
    when r->>'status'='ready' then r || '{"status":"accepted"}'::jsonb
    when r->>'status'='review' then r || '{"status":"skipped_review"}'::jsonb
    else r end order by n) into staged
 from jsonb_array_elements(i.rows) with ordinality x(r,n);
 found_rows:=jsonb_array_length(staged);
 select count(*) into accepted from jsonb_array_elements(staged) r where r->>'status'='accepted';
 if accepted=0 and not exists(select from jsonb_array_elements(staged) r where r->>'status'<>'quarantine')
 then return '{"error":422}'; end if;
 update ledger_accounts set revision=revision+1 where id=aid returning * into a;
 factor:=power(10::numeric,a.scale);
 insert into uploads(id,user_id,account_id,filename,date_from,date_to,rows_found,rows_accepted,rows_rejected)
 values(i.id,subject,aid,i.source,i.starts,i.ends,found_rows,accepted,found_rows-accepted);
 insert into transactions(user_id,account_id,upload_id,txn_date,merchant,category,amount,direction,
   transaction_type,dedupe_hash,minor,source_row,revision,classification,reference_hash)
 select subject,aid,i.id,(r->>'date')::date,r->>'merchant',r->>'category',(r->>'minor')::numeric/factor,
   r->>'direction',r->>'kind',r->>'fingerprint',(r->>'minor')::bigint,(r->>'line')::int,
   a.revision,r->'classification',r->>'reference'
 from jsonb_array_elements(staged) r where r->>'status'='accepted';
 outcome:=jsonb_build_object('upload_id',i.id,'rows_found',found_rows,'rows_accepted',accepted,
   'rows_rejected',found_rows-accepted,'period_start',i.starts,'period_end',i.ends,
   'months_available',1+12*(extract(year from i.ends)-extract(year from i.starts))
     +extract(month from i.ends)-extract(month from i.starts),'processing_status','completed',
   'account_id',aid,'revision',a.revision,'currency',a.currency,
   'balance_warnings',(select count(*) from jsonb_array_elements(staged) r where r ? 'warning'));
 -- Compatibility record is a pointer. Read current facts from the ledger, not this receipt.
 insert into processed_statement_summaries(user_id,upload_id,period_start,period_end,months_available,summary,data_quality)
 values(subject,i.id,i.starts,i.ends,(outcome->>'months_available')::int,outcome,
  jsonb_build_object('rows_rejected',found_rows-accepted)) returning id into summary_id;
 outcome:=outcome||jsonb_build_object('summary_id',summary_id);
 update ledger_imports set state='published',rows=staged,receipt=outcome,revision=a.revision where id=i.id;
 return outcome;
end $$;
revoke all on function public.ledger_write(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ledger_write(uuid,text,jsonb) to service_role;
commit;
