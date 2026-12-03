-- Applied to bygone-dev on Dec 3 as migration "ss_round_two".
alter table public.ss_inquiries
  add column if not exists utm jsonb check (pg_column_size(utm) < 2000),
  add column if not exists referrer text check (char_length(referrer) <= 500);
alter table public.ss_growth_checks
  add column if not exists results jsonb check (pg_column_size(results) < 4000);
