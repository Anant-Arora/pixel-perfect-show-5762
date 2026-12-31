begin;
alter table public.consent_records drop constraint consent_records_purpose_check;
alter table public.consent_records add constraint consent_records_purpose_check check
 (purpose in ('financial','external_ai','behavioural','journal','recommendations','memory','research','notifications','adaptive'));
-- Previous grants described narrower uses. Do not silently extend them.
insert into public.consent_records(user_id,purpose,granted,policy_version)
select distinct user_id,purpose,false,'2026-12-26' from public.consent_records
where purpose in ('behavioural','journal','recommendations','notifications') and granted;

create table public.habit_documents(
 user_id uuid not null, account_id uuid not null, purpose text not null
 check(purpose in ('behavioural','journal','recommendations')),
 version uuid not null default gen_random_uuid(), body jsonb not null check(octet_length(body::text)<=1000000),
 primary key(user_id,account_id,purpose),
 foreign key(user_id,account_id) references public.ledger_accounts(user_id,id) on delete cascade
);
alter table public.habit_documents enable row level security;
revoke all on public.habit_documents from public,anon,authenticated,service_role;
-- No client path even to owned documents. Only validated API writes.
grant select,insert,update,delete on public.habit_documents to service_role;
create function public.habit_revoke() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.granted then
  delete from public.habit_documents where user_id=new.user_id and
   (purpose=new.purpose or new.purpose='financial' or
    (purpose='recommendations' and new.purpose in ('behavioural','notifications')));
 end if;
 return new;
end $$;
create trigger habit_withdraw after insert on public.consent_records for each row execute function public.habit_revoke();

create function public.habit_access(subject uuid, aid uuid, scope text, op text, expected uuid,
 epoch bigint, ledger bigint, twin bigint, planning bigint, payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare doc public.habit_documents; stamp bigint; grants_list text[]; rev bigint;
begin
 perform pg_advisory_xact_lock(hashtext(subject::text));
 select revision into rev from public.ledger_accounts where user_id=subject and id=aid;
 if not found then return '{"error":404}'; end if;
 if op='erase' then
  delete from public.habit_documents where user_id=subject and account_id=aid;
  return '{"deleted":true}';
 end if;
 select max(id),array_agg(purpose order by purpose) filter(where granted and policy_version='2026-12-26')
 into stamp, grants_list from (select distinct on(purpose) id,purpose,granted,policy_version
 from public.consent_records where user_id=subject order by purpose,id desc) x;
 if (array['financial',scope] <@ grants_list) is not true or
 (scope='recommendations' and not ('behavioural'=any(grants_list))) then return '{"error":403}'; end if;
 select * into doc from public.habit_documents where user_id=subject and account_id=aid and purpose=scope;
 if scope='recommendations' and doc.body is not null then
  doc.body:=jsonb_set(doc.body,'{records}',coalesce((select jsonb_object_agg(key,value) from
   jsonb_each(doc.body->'records') where (value->>'at')::timestamptz>now()-interval '30 days'),'{}'));
  update public.habit_documents set body=doc.body where user_id=subject and account_id=aid and purpose=scope and body<>doc.body;
 end if;
 if op='read' then return jsonb_build_object('version',doc.version,'body',coalesce(doc.body,'{}'),
  'epoch',stamp,'permissions',grants_list,'ledger',rev); end if;
 if doc.version is distinct from expected or epoch is distinct from stamp or ledger is distinct from rev
 or (twin is not null and twin<>coalesce((select max(id) from public.twin_events where user_id=subject),0))
 or (planning is not null and planning<>coalesce((select revision from public.account_plans where id=aid and user_id=subject),0))
 then return '{"error":409}'; end if;
 if op='write' then
  if octet_length(payload::text)>1000000 then return '{"error":413}'; end if;
  insert into public.habit_documents(user_id,account_id,purpose,body) values(subject,aid,scope,payload)
  on conflict(user_id,account_id,purpose) do update set body=excluded.body,version=gen_random_uuid();
 end if;
 return '{"ok":true}';
end $$;
revoke all on function public.habit_access(uuid,uuid,text,text,uuid,bigint,bigint,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.habit_access(uuid,uuid,text,text,uuid,bigint,bigint,bigint,bigint,jsonb) to service_role;
-- Schedule with privileged maintenance credentials. Expiration only removes old records.
create function public.expire_habit_decisions() returns bigint
language plpgsql security invoker set search_path='' as $$
declare affected bigint;
begin
 update public.habit_documents d
 set body=jsonb_set(d.body,'{records}',coalesce((select jsonb_object_agg(key,value)
     from jsonb_each(d.body->'records') where (value->>'at')::timestamptz>now()-interval '30 days'),'{}')),
     version=gen_random_uuid()
 where purpose='recommendations' and exists(select from jsonb_each(d.body->'records')
     where (value->>'at')::timestamptz<=now()-interval '30 days');
 get diagnostics affected=row_count;
 return affected;
end $$;
revoke all on function public.expire_habit_decisions() from public,anon,authenticated;
grant execute on function public.expire_habit_decisions() to service_role;
commit;
