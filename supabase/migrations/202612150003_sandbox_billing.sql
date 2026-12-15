-- Sandbox only. Clients cannot create or change their subscription.
create table public.hypothesis_test_billing (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text unique not null check(customer_id like 'cus\_%'),
  status text not null default 'none',
  price_id text,
  subscription_id text unique,
  checkout_id text unique,
  checkout_expires bigint,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.hypothesis_test_billing enable row level security;
revoke all on public.hypothesis_test_billing from public, anon, authenticated;
grant select,insert,update on public.hypothesis_test_billing to service_role;
