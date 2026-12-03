-- Checkup and contact funnel, last 30 days. Run in the Supabase SQL editor.
with e as (
  select session_id, event, step from public.ss_events where created_at > now() - interval '30 days'
)
select label, sessions from (
  select 1 o, 'Started checkup' label, count(distinct session_id) sessions from e where event = 'checkup_start'
  union all select 2, 'Gave email', count(distinct session_id) from e where event = 'email_submit'
  union all select 3, 'Saw results', count(distinct session_id) from e where event = 'results_view'
  union all select 4, 'Clicked a plan', count(distinct session_id) from e where event = 'plan_cta_click'
  union all select 5, 'Sent checkup inquiry', count(distinct session_id) from e where event = 'inquiry_submit'
  union all select 6, 'Chose "try these first"', count(distinct session_id) from e where event = 'try_first_click'
  union all select 7, 'Home CTA clicks', count(distinct session_id) from e where event = 'cta_click'
  union all select 8, 'Sent home contact form', count(distinct session_id) from e where event = 'contact_submit'
) t order by o;

-- Where people stop inside the checkup: last step each session answered.
select step, count(*) sessions from (
  select distinct on (session_id) session_id, step from public.ss_events
  where event = 'step_answer' and created_at > now() - interval '30 days'
  order by session_id, created_at desc
) last group by step order by sessions desc;

-- Inquiries by source and plan.
select source, plan, count(*) from public.ss_inquiries
where created_at > now() - interval '30 days' group by 1, 2 order by 3 desc;
