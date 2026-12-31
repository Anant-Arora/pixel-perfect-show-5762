-- Reuse P02 withdrawal, expiry, RLS, account erasure and export.
alter table public.chat_messages add column thread_id uuid;
create index chat_thread on public.chat_messages(user_id,thread_id,created_at desc);

create function public.remember_topic(conversation uuid,topic text,lang text)
returns uuid language plpgsql security definer set search_path='' as $$
declare subject uuid:=auth.uid(); tid uuid:=coalesce(conversation,gen_random_uuid());
begin
 if subject is null or not public.active_session() or lang is null or lang not in ('en','hi','hinglish')
 or topic is null or topic not in ('summary','income','spend','search','category','merchant','recurring',
 'refunds','budget','velocity','compare','wealth','assets','history','cashflow','forecast','liquidity',
 'goals','purchase','scenario','reserve','savings','education') then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtext(subject::text));
 if (select count(*) from (select distinct on(purpose) granted, policy_version
   from public.consent_records where user_id=subject and purpose in ('memory','financial')
   order by purpose,id desc) p where granted and policy_version='2026-12-26')<>2
 then raise insufficient_privilege; end if;
 if conversation is not null and not exists(select from public.chat_messages
   where user_id=subject and thread_id=conversation and role='topic') then raise insufficient_privilege; end if;
 insert into public.chat_messages(user_id,role,content,thread_id,structured_data)
 values(subject,'topic',topic,tid,jsonb_build_object('language',lang));
 return tid;
end $$;
revoke all on function public.remember_topic(uuid,text,text) from public,anon;
grant execute on function public.remember_topic(uuid,text,text) to authenticated;
