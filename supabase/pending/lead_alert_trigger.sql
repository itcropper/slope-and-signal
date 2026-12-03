-- NOT APPLIED YET. Run once the lead-alert function is deployed and its secrets are set.
-- Then flip ALERTS_ON to true in public/index.html and public/growth-check/index.html.
-- (RESULTS_EMAIL_ON in the checkup goes true only once RESULTS_FROM is set on a verified domain.)
create extension if not exists pg_net with schema extensions;

alter table public.ss_inquiries add column if not exists alerted_at timestamptz;
alter table public.ss_growth_checks add column if not exists alerted_at timestamptz;

create or replace function public.ss_lead_alert() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://cdbaztbdvjnfwoqofwem.supabase.co/functions/v1/lead-alert',
    body := jsonb_build_object('table', TG_TABLE_NAME, 'id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  return new;
end $$;
revoke execute on function public.ss_lead_alert() from public, anon, authenticated;

drop trigger if exists ss_inquiry_alert on public.ss_inquiries;
create trigger ss_inquiry_alert after insert on public.ss_inquiries
  for each row execute function public.ss_lead_alert();

drop trigger if exists ss_checkup_alert on public.ss_growth_checks;
create trigger ss_checkup_alert after insert on public.ss_growth_checks
  for each row execute function public.ss_lead_alert();
