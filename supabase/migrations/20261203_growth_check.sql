-- Growth check funnel: two insert-only tables for the static site.
-- Lives in the bygone-dev Supabase project, so tables carry an ss_ (Slope & Signal) prefix to stay apart from Bygone's.
-- The site uses the publishable key, which maps to the anon role.
-- anon can INSERT and nothing else: no select, update or delete, so nobody can read leads back through the API.

create table if not exists public.ss_growth_checks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  first_name text check (char_length(first_name) <= 80),
  company text check (char_length(company) <= 80),
  here_for text check (here_for in ('me', 'co')),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  business_type text check (business_type in ('ecom', 'saas')),
  answers jsonb not null default '{}'::jsonb check (pg_column_size(answers) < 8000),
  scores jsonb not null default '{}'::jsonb check (pg_column_size(scores) < 2000),
  overall smallint check (overall between 0 and 100),
  weak_areas text[] check (cardinality(weak_areas) <= 5),
  recommended_modules text[] check (cardinality(recommended_modules) <= 5),
  referrer text check (char_length(referrer) <= 500),
  utm jsonb check (pg_column_size(utm) < 2000),
  quiz_version text check (char_length(quiz_version) <= 40)
);

create table if not exists public.ss_inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  growth_check_id uuid,
  name text check (char_length(name) <= 80),
  company text check (char_length(company) <= 80),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website text check (char_length(website) <= 200),
  business_type text check (business_type in ('ecom', 'saas')),
  focus_metric text check (char_length(focus_metric) <= 80),
  win_90 text check (char_length(win_90) <= 400),
  timing text check (timing in ('now', 'next', 'explore')),
  modules text[] check (cardinality(modules) <= 4),
  tools text[] check (cardinality(tools) <= 12),
  notes text check (char_length(notes) <= 2000),
  overall smallint check (overall between 0 and 100),
  quiz_version text check (char_length(quiz_version) <= 40)
);

alter table public.ss_growth_checks enable row level security;
alter table public.ss_inquiries enable row level security;

revoke all on public.ss_growth_checks from anon, authenticated;
revoke all on public.ss_inquiries from anon, authenticated;
grant insert on public.ss_growth_checks to anon;
grant insert on public.ss_inquiries to anon;

drop policy if exists "site can insert growth checks" on public.ss_growth_checks;
create policy "site can insert growth checks" on public.ss_growth_checks for insert to anon with check (true);
drop policy if exists "site can insert inquiries" on public.ss_inquiries;
create policy "site can insert inquiries" on public.ss_inquiries for insert to anon with check (true);

create index if not exists ss_inquiries_created_at_idx on public.ss_inquiries (created_at desc);
create index if not exists ss_growth_checks_created_at_idx on public.ss_growth_checks (created_at desc);
