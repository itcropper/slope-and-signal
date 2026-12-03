-- NOT APPLIED YET. Run once the lead-alert function is deployed and its two secrets are set.
-- Then flip ALERTS_ON to true in public/index.html and public/growth-check/index.html.
create extension if not exists pg_net with schema extensions;

alter table public.ss_inquiries add column if not exists alerted_at timestamptz;

create or replace function public.ss_inquiry_alert() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform net.http_post(
    url := 'https://cdbaztbdvjnfwoqofwem.supabase.co/functions/v1/lead-alert',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb
  );
  return new;
end $$;
revoke execute on function public.ss_inquiry_alert() from public, anon, authenticated;

drop trigger if exists ss_inquiry_alert on public.ss_inquiries;
create trigger ss_inquiry_alert after insert on public.ss_inquiries
  for each row execute function public.ss_inquiry_alert();
