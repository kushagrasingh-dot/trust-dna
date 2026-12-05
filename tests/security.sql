-- Authorization tests. Runs inside one transaction and rolls back, so it is safe on a live database.
begin;
create temp table t (k text primary key, v text) on commit drop;
create temp table results (n serial, test text, ok boolean) on commit drop;
grant all on t, results to authenticated, anon; grant all on sequence results_n_seq to authenticated, anon;

insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-4000-8000-00000000000a','a@sec.test','{"display_name":"Asha"}'),
 ('00000000-0000-4000-8000-00000000000b','b@sec.test','{"display_name":"Bharat"}'),
 ('00000000-0000-4000-8000-00000000000c','c@sec.test','{"display_name":"Chitra"}'),
 ('00000000-0000-4000-8000-00000000000d','d@sec.test','{"display_name":"Outsider"}');

create function pg_temp.act(u text) returns void language sql as
$$ select set_config('request.jwt.claims', json_build_object('sub','00000000-0000-4000-8000-00000000000'||u,'role','authenticated')::text, true) $$;
create function pg_temp.denied(name text, q text) returns void language plpgsql as $$
begin
  begin execute q; insert into results(test,ok) values (name,false);
  exception when others then insert into results(test,ok) values (name,true); end;
end $$;
create function pg_temp.check_(name text, c boolean) returns void language sql as
$$ insert into results(test,ok) values (name, coalesce(c,false)) $$;

set local role authenticated;
select pg_temp.act('a'); select public.create_family('Test family');
insert into t select 'code', invite_code from public.families;
select pg_temp.act('b'); select public.join_family((select lower(v) from t where k='code'));
select pg_temp.act('c'); select public.join_family((select v from t where k='code'));
select pg_temp.check_('three members visible', (select count(*) from public.family_members)=3);
select pg_temp.act('d');
select pg_temp.check_('outsider sees no families', (select count(*) from public.families)=0);
select pg_temp.check_('outsider sees only own profile', (select count(*) from public.profiles)=1);
select pg_temp.denied('wrong invite code rejected', $q$select public.join_family('AAAAA-AAAAA')$q$);

select pg_temp.act('a');
select pg_temp.denied('cannot send to self', $q$select public.create_verification_request('00000000-0000-4000-8000-00000000000a','is it me')$q$);
select pg_temp.denied('cannot send outside family', $q$select public.create_verification_request('00000000-0000-4000-8000-00000000000d','hello there')$q$);
select pg_temp.denied('blank note rejected', $q$select public.create_verification_request('00000000-0000-4000-8000-00000000000b','  ')$q$);
insert into t select 'r1', id::text from public.create_verification_request('00000000-0000-4000-8000-00000000000b','Did you ask me for money?');
select pg_temp.check_('window is five minutes', (select expires_at-created_at = interval '5 minutes' from public.verification_requests));
select pg_temp.denied('duplicate open request rejected', $q$select public.create_verification_request('00000000-0000-4000-8000-00000000000b','again')$q$);
select pg_temp.denied('requester cannot self-approve', $q$select public.respond_to_request((select v::uuid from t where k='r1'),true)$q$);
select pg_temp.denied('direct update blocked', $q$update public.verification_requests set status='approved'$q$);
select pg_temp.denied('direct insert blocked', $q$insert into public.family_members(family_id,user_id) select id,'00000000-0000-4000-8000-00000000000d' from public.families$q$);
select pg_temp.denied('history cannot be deleted', $q$delete from public.activity_events$q$);
select pg_temp.denied('private sweep not callable', $q$select private.expire_stale()$q$);
select pg_temp.act('c');
select pg_temp.denied('third member cannot approve', $q$select public.respond_to_request((select v::uuid from t where k='r1'),true)$q$);
select pg_temp.denied('third member cannot withdraw', $q$select public.cancel_request((select v::uuid from t where k='r1'))$q$);
select pg_temp.denied('non-owner cannot remove', $q$select public.remove_member('00000000-0000-4000-8000-00000000000b')$q$);
select pg_temp.denied('non-owner cannot rotate code', $q$select public.rotate_invite_code()$q$);
select pg_temp.act('d');
select pg_temp.denied('outsider cannot approve', $q$select public.respond_to_request((select v::uuid from t where k='r1'),true)$q$);
select pg_temp.check_('outsider sees no requests', (select count(*) from public.verification_requests)=0);
select pg_temp.check_('outsider sees no history', (select count(*) from public.activity_events)=0);

select pg_temp.act('b');
select pg_temp.check_('recipient approves', (select status='approved' from public.respond_to_request((select v::uuid from t where k='r1'),true)));
select pg_temp.denied('cannot answer twice', $q$select public.respond_to_request((select v::uuid from t where k='r1'),false)$q$);
select pg_temp.act('a');
insert into t select 'r2', id::text from public.create_verification_request('00000000-0000-4000-8000-00000000000c','Second check');
select pg_temp.act('c');
select pg_temp.check_('recipient rejects', (select status='rejected' from public.respond_to_request((select v::uuid from t where k='r2'),false)));

-- an already-lapsed request, inserted as the database owner
reset role;
insert into public.verification_requests (id,family_id,requester_id,recipient_id,requester_name,recipient_name,note,created_at,expires_at)
select '00000000-0000-4000-8000-0000000000e1', family_id, '00000000-0000-4000-8000-00000000000a','00000000-0000-4000-8000-00000000000b','Asha','Bharat','Old request', now()-interval '6 minutes', now()-interval '1 minute'
from public.family_members where user_id='00000000-0000-4000-8000-00000000000a';
set local role authenticated;
select pg_temp.act('b');
select pg_temp.check_('late approval becomes expired', (select status='expired' from public.respond_to_request('00000000-0000-4000-8000-0000000000e1',true)));
select pg_temp.check_('history has requested/approved/rejected/expired', (select count(distinct type)=4 from public.activity_events));

select pg_temp.act('a');
select public.create_verification_request('00000000-0000-4000-8000-00000000000b','Pending at removal');
select public.remove_member('00000000-0000-4000-8000-00000000000b');
select pg_temp.check_('removal cancels open request', (select status='cancelled' from public.verification_requests where note='Pending at removal'));
select pg_temp.check_('removal replaces invite code', (select invite_code <> (select v from t where k='code') from public.families));
select pg_temp.act('b');
select pg_temp.check_('removed member loses access', (select count(*) from public.verification_requests)=0);
select pg_temp.act('a'); select public.leave_family();
select pg_temp.act('c');
select pg_temp.check_('ownership passes on', (select role='owner' from public.family_members where user_id='00000000-0000-4000-8000-00000000000c'));

reset role; set local role anon; select set_config('request.jwt.claims','',true);
select pg_temp.denied('anonymous cannot read', $q$select * from public.families$q$);
select pg_temp.denied('anonymous cannot call functions', $q$select public.create_family('x family')$q$);
reset role;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed,
       coalesce(string_agg(test, '; ') filter (where not ok), 'none') as failures from results;
rollback;
