begin;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into auth.sessions select id,id,null from auth.users;
insert into profiles(id) select id from auth.users;
insert into uploads(id,user_id) select id,id from auth.users;
insert into transactions(user_id,upload_id) select id,id from auth.users;
insert into processed_statement_summaries(user_id,upload_id,summary) select id,id,'{}' from auth.users;
insert into nudges(id,user_id) select id,id from auth.users;
insert into nudge_feedback(user_id,nudge_id) select id,id from auth.users;
insert into profile_answers(user_id) select id from auth.users;
insert into spending_profiles(user_id) select id from auth.users;
insert into chat_messages(user_id,role,content) select id,'user','synthetic' from auth.users;
do $$ begin
 begin
 insert into transactions(user_id,upload_id) select a.id,b.id from auth.users a,auth.users b where a.id<>b.id;
 raise exception 'foreign parent allowed';
 exception when foreign_key_violation then null; end;
end $$;
set local role anon;
do $$ begin
 begin perform * from transactions; raise exception 'anonymous read';
 exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000002","session_id":"00000000-0000-0000-0000-000000000002"}';
select record_consent('financial',true,'2026-12-26');
set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000001","session_id":"00000000-0000-0000-0000-000000000001"}';
do $$ declare affected int; begin update profiles set dashboard='{"dark":true}'; get diagnostics affected = row_count; if affected<>1 then raise exception 'dashboard ownership failed'; end if; end $$;
select record_consent('financial',false,'2026-12-26');
do $$ declare t text; n int; begin
 foreach t in array array['profiles','profile_answers','uploads','transactions','nudges','nudge_feedback',
 'chat_messages','spending_profiles','processed_statement_summaries','consent_records'] loop
  execute format('select count(*) from %I',t) into n;
  if n<>1 then raise exception 'read isolation %',t; end if;
  execute format('select count(*) from %I where %I<>auth.uid()',t,case when t='profiles' then 'id' else 'user_id' end) into n;
  if n<>0 then raise exception 'wrong user %',t; end if;
  if t not in ('profiles','consent_records') then
   execute format('delete from %I where user_id<>auth.uid()',t);
   get diagnostics n=row_count;
   if n<>0 then raise exception 'foreign deletion'; end if;
  end if;
 end loop;
 update profiles set currency='EUR';
 get diagnostics n=row_count;
 if n<>1 then raise exception 'profile update'; end if;
 begin update profiles set id='00000000-0000-0000-0000-000000000002';
 raise exception 'owner transfer'; exception when insufficient_privilege then null; end;
 begin update processed_statement_summaries set summary='{}';
 raise exception 'derived write'; exception when insufficient_privilege then null; end;
 begin insert into consent_records(user_id,purpose,granted,policy_version) values(auth.uid(),'memory',true,'x');
 raise exception 'consent write'; exception when insufficient_privilege then null; end;
end $$;
do $$ declare affected int; begin update profiles set dashboard='{"dark":true}'; get diagnostics affected = row_count; if affected<>1 then raise exception 'dashboard ownership failed'; end if; end $$;
select record_consent('financial',true,'2026-12-26');
select record_consent('memory',true,'2026-12-26');
select remember_topic(null,'summary','hi');
select record_consent('memory',false,'2026-12-26');
do $$ begin if exists(select from chat_messages) then raise exception 'memory withdrawal'; end if; end $$;
do $$ begin perform remember_topic(null,'summary','en'); raise exception 'revoked memory'; exception when insufficient_privilege then null; end $$;
reset role;
delete from auth.sessions where user_id=auth.uid();
set local role authenticated;
do $$ begin if exists(select from transactions) then raise exception 'revoked'; end if; end $$;
reset role;
delete from auth.users where id=auth.uid();
do $$ begin if (select count(*) from transactions)<>1 or (select count(*) from chat_messages)<>1
 or exists(select from consent_records where user_id=auth.uid()) then raise exception 'cascade'; end if; end $$;
rollback;
