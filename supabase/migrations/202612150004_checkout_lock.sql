-- Only trusted billing code can create checkout sessions. Concurrent requests
-- for two different plans cannot leave two open sessions for one account.
alter table public.hypothesis_test_billing add column lock_until timestamptz not null default 'epoch';
create policy server_billing_only on public.hypothesis_test_billing
 as restrictive for all to anon, authenticated using(false) with check(false);
