-- Disposable fixtures. Run as postgres, no user or application changes persist.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('10000000-0000-4000-9000-000000000001','owner@example.invalid',now()),
 ('10000000-0000-4000-9000-000000000002','reader@example.invalid',now()),
 ('10000000-0000-4000-9000-000000000003','other@example.invalid',now());
set local role authenticated;
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000002","aal":"aal1","role":"authenticated"}';
insert into public.research_profiles(display_name) values ('Reader');
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000001","aal":"aal1","role":"authenticated"}';
insert into public.research_workspaces(records) values ('{}');
insert into public.research_profiles(display_name) values ('Owner');
insert into public.study_rooms(title,claim,method,version) values ('QA','Claim','Method',1);
insert into public.study_members(room_id,researcher_id,access)
 select id,'10000000-0000-4000-9000-000000000002','reader' from public.study_rooms;
insert into public.study_notes(room_id,body) select id,'First note' from public.study_rooms;
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000003","aal":"aal1","role":"authenticated"}';
do $$begin
 if exists(select from public.study_rooms) or exists(select from public.study_notes) or exists(select from public.research_profiles) or exists(select from public.research_workspaces) then raise exception 'Unrelated user saw records'; end if;
end$$;
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000002","aal":"aal1","role":"authenticated"}';
do $$begin
 if (select count(*) from public.study_notes)<>1 or exists(select from public.research_workspaces) then raise exception 'Reader scope'; end if;
 update public.study_members set access='contributor';
 if found then raise exception 'Reader changed role';end if;
 begin
  insert into public.study_notes(room_id,body) select id,'Reader' from public.study_rooms;
  raise exception 'Reader could contribute';
 exception when insufficient_privilege then null;end;
end$$;
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000001","aal":"aal1","role":"authenticated"}';
update public.study_members set access='contributor';
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000002","aal":"aal1","role":"authenticated"}';
insert into public.study_notes(room_id,body) select id,'Contributor' from public.study_rooms;
do $$begin if (select count(*) from public.study_notes)<>2 then raise exception 'Contributor failed';end if;end$$;
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000001","aal":"aal1","role":"authenticated"}';
delete from public.study_members;
set local request.jwt.claims='{"sub":"10000000-0000-4000-9000-000000000002","aal":"aal1","role":"authenticated"}';
do $$begin if exists(select from public.study_rooms) or exists(select from public.study_notes) then raise exception 'Revoke failed';end if;end$$;
select 'PASS owner, outsider, reader, contributor, revocation' as outcome;
rollback;
