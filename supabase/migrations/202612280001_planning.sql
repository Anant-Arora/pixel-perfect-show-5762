begin;
-- One bounded document per account. Only the validated service may change it.
create table public.account_plans (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 revision bigint not null,
 request_id uuid not null,
 fingerprint text not null,
 data jsonb not null check (octet_length(data::text)<=1500000),
 foreign key(user_id,id) references public.ledger_accounts(user_id,id) on delete cascade
);
create index plans_owner on public.account_plans(user_id,id);
alter table public.account_plans enable row level security;
revoke all on public.account_plans from public,anon,authenticated,service_role;
grant select on public.account_plans to authenticated;
grant select,insert,update on public.account_plans to service_role;
create policy owned on public.account_plans for select to authenticated
 using(user_id=(select auth.uid()) and (select public.active_session()));
create function public.plan_commit(subject uuid, aid uuid, expected bigint, vintage bigint,
 rid uuid, digest text, body jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare old_row public.account_plans;
begin
 perform pg_advisory_xact_lock(hashtext(subject::text));
 if (select granted and policy_version='2026-12-26' from public.consent_records
     where user_id=subject and purpose='financial' order by id desc limit 1) is not true
 then return '{"error":403}'; end if;
 if not exists(select from public.ledger_accounts where user_id=subject and id=aid)
 then return '{"error":404}'; end if;
 select * into old_row from public.account_plans where user_id=subject and id=aid for update;
 if old_row.request_id=rid and old_row.fingerprint=digest then return '{"ok":true}'; end if;
 if old_row.request_id=rid or coalesce(old_row.revision,0) is distinct from expected
 or coalesce((select max(id) from public.twin_events where user_id=subject),0) is distinct from vintage
 then return '{"error":409}'; end if;
 if octet_length(body::text)>1500000 then return '{"error":413}'; end if;
 insert into public.account_plans values(aid,subject,expected+1,rid,digest,body)
 on conflict(id) do update set revision=excluded.revision,request_id=excluded.request_id,
 fingerprint=excluded.fingerprint,data=excluded.data where account_plans.user_id=subject;
 return '{"ok":true}';
end $$;
revoke all on function public.plan_commit(uuid,uuid,bigint,bigint,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.plan_commit(uuid,uuid,bigint,bigint,uuid,text,jsonb) to service_role;
commit;
