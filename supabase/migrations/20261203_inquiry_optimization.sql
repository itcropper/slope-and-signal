-- Applied to bygone-dev on Dec 3 as migration "ss_inquiry_optimization".
alter table public.ss_inquiries
  add column if not exists source text check (source in ('contact','checkup','tier')),
  add column if not exists plan text check (plan in ('unsure','focus','snapshot','focused','month')),
  add column if not exists page text check (char_length(page) <= 300);

alter table public.ss_growth_checks
  add column if not exists role text check (char_length(role) <= 40),
  add column if not exists recommended_plan text check (recommended_plan in ('none','focus','snapshot','focused','month')),
  add column if not exists checkin_ok boolean;

create table if not exists public.ss_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  event text not null check (char_length(event) <= 40),
  step text check (char_length(step) <= 40),
  props jsonb check (pg_column_size(props) < 2000),
  page text check (char_length(page) <= 300),
  created_at timestamptz not null default now()
);
alter table public.ss_events enable row level security;
create policy "anon can insert events" on public.ss_events for insert to anon with check (true);
create index if not exists ss_events_created_at_idx on public.ss_events (created_at);

create table if not exists public.ss_heartbeat (
  id bigint generated always as identity primary key,
  source text check (char_length(source) <= 40),
  created_at timestamptz not null default now()
);
alter table public.ss_heartbeat enable row level security;
create policy "anon can insert heartbeat" on public.ss_heartbeat for insert to anon with check (true);

grant insert on public.ss_events to anon;
grant insert on public.ss_heartbeat to anon;
revoke select, update, delete on public.ss_events from anon;
revoke select, update, delete on public.ss_heartbeat from anon;
