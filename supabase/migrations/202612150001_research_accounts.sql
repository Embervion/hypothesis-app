-- One private workspace per researcher. Only a deliberately selected study
-- summary is copied to a room. A collaborator cannot read the source workspace.
create schema if not exists research_private;
revoke all on schema research_private from public, anon;
grant usage on schema research_private to authenticated;
create function research_private.verified() returns boolean language sql stable security definer set search_path='' as $$
 select (auth.jwt()->>'aal'='aal2' or not exists (
   select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified'))
 and exists (select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null)
$$;
revoke all on function research_private.verified() from public,anon;
grant execute on function research_private.verified() to authenticated;

create table public.research_profiles (
 id uuid primary key default auth.uid() references auth.users on delete cascade,
 display_name text not null check (length(trim(display_name)) between 1 and 80),
 affiliation text not null default '' check(length(affiliation)<=160),
 interests text not null default '' check(length(interests)<=600)
);
create table public.research_workspaces (
 owner_id uuid primary key default auth.uid() references auth.users on delete cascade,
 revision bigint not null default 1 check(revision>0),
 records jsonb not null check(jsonb_typeof(records)='object' and octet_length(records::text)<=16777216)
);
create table public.study_rooms (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 title text not null check(length(title) between 1 and 500),
 claim text not null, method text not null, version int not null check(version>0),
 created_at timestamptz not null default now(),
 unique(id,owner_id)
);
create index study_rooms_owner on public.study_rooms(owner_id);
create table public.study_members (
 room_id uuid not null, owner_id uuid not null default auth.uid(),
 researcher_id uuid not null references public.research_profiles(id) on delete cascade,
 access text not null check(access in ('reader','contributor')),
 primary key(room_id,researcher_id), check(owner_id<>researcher_id),
 foreign key(room_id,owner_id) references public.study_rooms(id,owner_id) on delete cascade
);
create index study_members_reader on public.study_members(researcher_id,room_id);
create index study_members_owner on public.study_members(owner_id,room_id);
create table public.study_notes (
 id uuid primary key default gen_random_uuid(),
 room_id uuid not null references public.study_rooms on delete cascade,
 author_id uuid not null default auth.uid() references auth.users on delete cascade,
 body text not null check(length(trim(body)) between 1 and 6000),
 created_at timestamptz not null default now()
);
create index study_notes_room on public.study_notes(room_id,created_at);
create index study_notes_author on public.study_notes(author_id);
do $$
declare t text;
begin
 foreach t in array array['research_profiles','research_workspaces','study_rooms','study_members','study_notes'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy verified_account on public.%I as restrictive for all to authenticated using ((select research_private.verified()))',t);
 end loop;
end $$;
grant insert,update on public.research_profiles to authenticated;
grant insert(records),update(records,revision) on public.research_workspaces to authenticated;
grant insert(title,claim,method,version), delete on public.study_rooms to authenticated;
grant insert(room_id,researcher_id,access),update(access),delete on public.study_members to authenticated;
grant insert(room_id,body) on public.study_notes to authenticated;

create policy own_profile on public.research_profiles for all to authenticated using(id=(select auth.uid()));
create policy teammates on public.research_profiles for select to authenticated using(
 exists(select 1 from public.study_members m where
  (m.researcher_id=id and m.owner_id=(select auth.uid())) or
  (m.owner_id=id and m.researcher_id=(select auth.uid()))));
create policy private_workspace on public.research_workspaces for all to authenticated using(owner_id=(select auth.uid()));
create policy owned_room on public.study_rooms for all to authenticated using(owner_id=(select auth.uid()));
create policy invited_room on public.study_rooms for select to authenticated using(
 exists(select 1 from public.study_members m where m.room_id=study_rooms.id and m.researcher_id=(select auth.uid())));
create policy manage_members on public.study_members for all to authenticated using(owner_id=(select auth.uid()));
create policy own_membership on public.study_members for select to authenticated using(researcher_id=(select auth.uid()));
create policy read_notes on public.study_notes for select to authenticated using(
 exists(select 1 from public.study_rooms r where r.id=study_notes.room_id));
create policy add_notes on public.study_notes for insert to authenticated with check(
 author_id=(select auth.uid()) and (
 exists(select 1 from public.study_rooms r where r.id=study_notes.room_id and r.owner_id=(select auth.uid()))
 or exists(select 1 from public.study_members m where m.room_id=study_notes.room_id and m.researcher_id=(select auth.uid()) and access='contributor')));
alter publication supabase_realtime add table public.study_notes;

insert into storage.buckets(id,name,public,file_size_limit)
 values('research-files','research-files',false,33554432);
create policy private_research_files on storage.objects for select to authenticated using(
 bucket_id='research-files' and (storage.foldername(name))[1]=(select auth.uid()::text) and (select research_private.verified()));
create policy upload_research_files on storage.objects for insert to authenticated with check(
 bucket_id='research-files' and (storage.foldername(name))[1]=(select auth.uid()::text) and (select research_private.verified()));
create policy remove_research_files on storage.objects for delete to authenticated using(
 bucket_id='research-files' and (storage.foldername(name))[1]=(select auth.uid()::text) and (select research_private.verified()));
