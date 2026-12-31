begin;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into auth.sessions select id,id,null from auth.users;
insert into public.ledger_accounts(id,user_id,label,currency,scale,zone) select id,id,'Test','INR',2,'UTC' from auth.users;
set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-0000-0000-000000000001","session_id":"00000000-0000-0000-0000-000000000001"}';
select record_consent('financial',true,'2026-12-26');
select record_consent('behavioural',true,'2026-12-26');
do $$ begin
 begin perform * from habit_documents; raise exception 'client access';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ declare a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:='00000000-0000-0000-0000-000000000002'; v jsonb; e bigint;
begin
 if habit_access(a,b,'journal','read',null,null,null,null,null,null)->>'error' is distinct from '404' then raise exception 'foreign access'; end if;
 if habit_access(a,a,'journal','read',null,null,null,null,null,null)->>'error' is distinct from '403' then raise exception 'journal access'; end if;
 v:=habit_access(a,a,'behavioural','read',null,null,null,null,null,null);
 e:=(v->>'epoch')::bigint;
 if habit_access(a,a,'behavioural','write',null,e,0,null,null,'{}')->>'ok' is distinct from 'true' then raise exception 'write'; end if;
 if habit_access(a,a,'behavioural','write',null,e,0,null,null,'{}')->>'error' is distinct from '409' then raise exception 'race'; end if;
 insert into habit_documents(user_id,account_id,purpose,body)
 values(a,a,'recommendations',jsonb_build_object('records',jsonb_build_object(
 'old',jsonb_build_object('at',now()-interval '31 days'),'new',jsonb_build_object('at',now()))));
 if expire_habit_decisions()<>1 then raise exception 'retention count'; end if;
 if (select jsonb_object_keys(body->'records') from habit_documents where purpose='recommendations')
 is distinct from 'new' then raise exception 'retention boundary'; end if;
 begin insert into habit_documents(user_id,account_id,purpose,body) values(b,a,'journal','{}');
 raise exception 'foreign account'; exception when foreign_key_violation then null; end;
end $$;
reset role;
set local role authenticated;
select record_consent('behavioural',false,'2026-12-26');
reset role;
do $$ begin if exists(select from habit_documents) then raise exception 'withdrawal'; end if; end $$;
rollback;
