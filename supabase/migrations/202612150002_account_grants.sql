-- The project bootstrap event trigger is not a client RPC.
do $$begin
 if to_regprocedure('public.rls_auto_enable()') is not null then
  revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
 end if;
end$$;
-- Bind each new workspace to the account that started the save, even if the
-- browser session changes while it is in flight. RLS verifies that identity.
grant insert(owner_id) on public.research_workspaces to authenticated;
