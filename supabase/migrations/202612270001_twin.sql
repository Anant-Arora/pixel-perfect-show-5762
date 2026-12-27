begin;
-- One monotonic observation order per owner, including atomic multi-account changes.
create table public.twin_events (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 recorded timestamptz not null default clock_timestamp(),
 account_id uuid, ledger_revision bigint, effective date, request_id uuid,
 entity uuid, kind text not null check(kind in ('ledger','asset','debt','reserve','commitment','account','scope')),
 data jsonb not null default '{}',
 foreign key(user_id,account_id) references public.ledger_accounts(user_id,id) on delete cascade,
 unique(user_id,request_id), unique(account_id,ledger_revision),
 check((kind='ledger')=(ledger_revision is not null)),
 check(kind='ledger' or (entity is not null and effective is not null and request_id is not null))
);
create index twin_cut on public.twin_events(user_id,recorded,id);
create index twin_entity_history on public.twin_events(user_id,entity,effective,id);
create index twin_undo on public.ledger_corrections(transaction_id,revision);
-- Immutable cash increments, one checkpoint per import per day. Classifications never change cash.
create table public.twin_days (
 id uuid primary key default gen_random_uuid(),user_id uuid not null,account_id uuid not null,
 import_id uuid not null,day date not null,delta numeric(30,0) not null,
 foreign key(user_id,account_id,import_id) references public.ledger_imports(user_id,account_id,id) on delete cascade,
 unique(import_id,day)
);
create index twin_prefix on public.twin_days(user_id,account_id,day);
do $$
declare t text;
begin
 foreach t in array array['twin_events','twin_days'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('grant select,insert on public.%I to service_role',t);
  execute format('create policy owned on public.%I for select to authenticated using
    (user_id=(select auth.uid()) and (select public.active_session()))',t);
 end loop;
end $$;
grant usage on sequence public.twin_events_id_seq to service_role;
create function public.twin_track() returns trigger language plpgsql security invoker
set search_path='' as $$
declare stamp timestamptz;
begin
 if tg_table_name='ledger_accounts' then
  stamp:=nullif(current_setting('cashronicle.twin_time',true),'')::timestamptz;
  if stamp is null then
    stamp:=clock_timestamp();
    perform set_config('cashronicle.twin_time',stamp::text,true);
  end if;
  insert into public.twin_events(user_id,account_id,ledger_revision,kind,recorded)
   values(new.user_id,new.id,new.revision,'ledger',stamp);
 else
  insert into public.twin_days(user_id,account_id,import_id,day,delta)
   select user_id,account_id,upload_id,txn_date,sum(case when direction='credit' then minor else -minor end)
   from public.transactions where upload_id=new.id group by user_id,account_id,upload_id,txn_date;
 end if;
 return new;
end $$;
revoke all on function public.twin_track() from public,anon,authenticated;
create trigger twin_revision after insert or update of revision on public.ledger_accounts
 for each row execute function public.twin_track();
create trigger twin_publish after update of state on public.ledger_imports
 for each row when (old.state='preview' and new.state='published') execute function public.twin_track();
-- Legacy observation time starts here. Never substitute an upload preview timestamp.
insert into public.twin_events(user_id,account_id,ledger_revision,kind,recorded)
 select user_id,id,revision,'ledger',statement_timestamp() from public.ledger_accounts;
insert into public.twin_days(user_id,account_id,import_id,day,delta)
 select user_id,account_id,upload_id,txn_date,sum(case when direction='credit' then minor else -minor end)
 from public.transactions where account_id is not null group by user_id,account_id,upload_id,txn_date;

create function public.twin_write(subject uuid, payload jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 e public.twin_events%rowtype;
 k text:=payload->>'kind'; body jsonb:=payload->'data';
 aid uuid:=(payload->>'account_id')::uuid;
 item uuid:=(payload->>'entity')::uuid;
 rid uuid:=(payload->>'request_id')::uuid;
 d date:=(payload->>'effective')::date;
begin
 perform pg_advisory_xact_lock(hashtext(subject::text));
 if (select granted and policy_version='2026-12-26' from public.consent_records where user_id=subject
    and purpose='financial' order by id desc limit 1) is not true then return '{"error":403}'; end if;
 select * into e from public.twin_events where user_id=subject and request_id=rid;
 if found then
  if (e.entity,e.kind,e.effective,e.account_id,e.data) is distinct from (item,k,d,aid,body)
    then return '{"error":409}'; end if;
  return to_jsonb(e);
 end if;
 if coalesce((select max(id) from public.twin_events where user_id=subject),0)
    is distinct from (payload->>'revision')::bigint then return '{"error":409}'; end if;
 if aid is not null and not exists(select from public.ledger_accounts where user_id=subject and id=aid
   and currency=body->>'currency') then return '{"error":404}'; end if;
 if k<>'account' and exists(select from public.ledger_accounts where user_id=subject and id=item)
 then return '{"error":409}'; end if;
 if k='account' and item is distinct from aid then return '{"error":422}'; end if;
 if exists(select from public.twin_events where user_id=subject and entity=item and
   (kind<>k or data->>'currency'<>body->>'currency' or account_id is distinct from aid or
    data->>'class_name'<>body->>'class_name')) then return '{"error":409}'; end if;
 -- One stable identity per named holding. Ledger accounts may only be annotated, never cloned.
 if exists(select from public.twin_events where user_id=subject and entity<>item and
   data->>'currency'=body->>'currency' and
   ((k='scope' and kind=k) or (kind in ('asset','debt','commitment','reserve') and
    lower(btrim(data->>'label'))=lower(btrim(body->>'label'))))) or
   (k='asset' and exists(select from public.ledger_accounts where user_id=subject
     and currency=body->>'currency' and lower(btrim(label))=lower(btrim(body->>'label'))))
   then return '{"error":409}'; end if;
 insert into public.twin_events(user_id,account_id,effective,request_id,entity,kind,data)
 values(subject,aid,d,rid,item,k,body) returning * into e;
 return to_jsonb(e);
end $$;
revoke all on function public.twin_write(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.twin_write(uuid,jsonb) to service_role;

-- One MVCC statement for owner, revision, checkpoints and correction replay.
create function public.twin_read(ccy text, first_day date, last_day date, known timestamptz default null)
returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare observed timestamptz;
begin
 -- Wait for an in-flight publication before assigning a reusable information watermark.
 perform pg_advisory_xact_lock_shared(hashtext(auth.uid()::text));
 observed:=clock_timestamp();
 return (
with cutoff as (select least(coalesce(known,observed),observed) as stamp),
 events as materialized (
  select * from public.twin_events where user_id=auth.uid() and recorded<=(select stamp from cutoff)
 ), versions as (
  select account_id,max(ledger_revision) rev from events where kind='ledger' group by account_id
 ), accounts as (
  select a.id,a.label,a.zone,a.opening_day,a.opening_minor,v.rev revision from public.ledger_accounts a
  join versions v on v.account_id=a.id where a.currency=ccy
 ), imports as materialized (
  select i.id,i.account_id,i.starts,i.ends,i.declared,i.receipt,i.revision from public.ledger_imports i
  join accounts a on i.account_id=a.id and i.revision<=a.revision where i.state='published' and i.starts<=last_day
 ), facts as materialized (
  select t.id,t.account_id,t.upload_id,t.txn_date,t.minor,t.direction,
    coalesce(c.previous->>'kind',t.transaction_type) transaction_type,
    coalesce(c.previous->>'category',t.category) category,
    coalesce(c.previous->>'merchant',t.merchant) merchant,
    case when c.previous is null then t.subcategory else c.previous->>'subcategory' end subcategory
  from public.transactions t join imports i on t.upload_id=i.id join accounts a on t.account_id=a.id
  left join lateral (select previous from public.ledger_corrections where transaction_id=t.id
      and revision>a.revision order by revision limit 1) c on t.revision>a.revision
  where t.txn_date between first_day and last_day order by t.txn_date,t.id limit 50001
 )
select case when not public.active_session() or (select granted and policy_version='2026-12-26'
 from public.consent_records where purpose='financial' order by id desc limit 1) is not true
 then '{"error":403}'::jsonb
 when (select count(*) from facts)>50000 then '{"error":413}'::jsonb
 else jsonb_build_object('revision',coalesce((select max(id) from events),0),
 'known',(select stamp from cutoff),'accounts',(select jsonb_agg(a order by id) from accounts a),
 'events',(select jsonb_agg(e order by effective,id) from events e where kind<>'ledger'
    and data->>'currency'=ccy and effective<=last_day),
 'imports',(select jsonb_agg(i order by id) from imports i),
 'review_count',(select count(*) from public.ledger_imports i
   join imports f on i.id=f.id cross join lateral jsonb_array_elements(i.rows) r
   where f.receipt->>'rows_rejected'<>'0' and r->>'status' in ('duplicate','skipped_review')),
 'postings',(select jsonb_agg(f order by txn_date,id) from facts f),
 'prefix',(select jsonb_agg(p order by day,account_id) from
  (select d.account_id,d.day,sum(d.delta) delta from public.twin_days d join imports i on i.id=d.import_id
    where d.day<first_day group by d.account_id,d.day) p),
 'edits',(select jsonb_agg(jsonb_build_object('id',l.id,'transaction',l.transaction_id,
   'revision',l.revision,'before',l.previous,'after',l.replacement) order by l.revision,l.id)
    from public.ledger_corrections l join accounts a on a.id=l.account_id
    join facts f on f.id=l.transaction_id where l.revision<=a.revision))
 end);
end $$;
revoke all on function public.twin_read(text,date,date,timestamptz) from public,anon;
grant execute on function public.twin_read(text,date,date,timestamptz) to authenticated;
commit;
