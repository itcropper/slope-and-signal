-- Site funnel, last 30 days. Run in the Supabase SQL editor.
-- Events: page_view (home), checkup_view (checkup page load), checkup_start (first answer),
-- email_submit, results_view, plan_cta_click, inquiry_submit, try_first_click, results_share, shared_view,
-- cta_click and contact_submit (home).
with e as (
  select session_id, event, step, props from public.ss_events where created_at > now() - interval '30 days'
)
select label, sessions from (
  select 1 o, 'Home visits' label, count(distinct session_id) sessions from e where event = 'page_view'
  union all select 2, 'Checkup page views', count(distinct session_id) from e where event = 'checkup_view'
  union all select 3, 'Answered first question', count(distinct session_id) from e where event = 'checkup_start'
  union all select 4, 'Gave email', count(distinct session_id) from e where event = 'email_submit'
  union all select 5, 'Saw results', count(distinct session_id) from e where event = 'results_view'
  union all select 6, 'Clicked a plan', count(distinct session_id) from e where event = 'plan_cta_click'
  union all select 7, 'Sent checkup inquiry', count(distinct session_id) from e where event = 'inquiry_submit'
  union all select 8, 'Chose "try these first"', count(distinct session_id) from e where event = 'try_first_click'
  union all select 9, 'Shared results', count(distinct session_id) from e where event = 'results_share'
  union all select 10, 'Opened a shared result', count(distinct session_id) from e where event = 'shared_view'
  union all select 11, 'Home CTA clicks', count(distinct session_id) from e where event = 'cta_click'
  union all select 12, 'Sent home contact form', count(distinct session_id) from e where event = 'contact_submit'
) t order by o;

-- Visits by source (home and checkup page loads).
select event, coalesce(props->>'for', props->>'src', props->'utm'->>'utm_source', nullif(props->>'referrer', ''), 'direct') as source,
       props->>'device' as device, count(distinct session_id) sessions
from public.ss_events
where event in ('page_view', 'checkup_view') and created_at > now() - interval '30 days'
group by 1, 2, 3 order by sessions desc;

-- Where people stop inside the checkup: last step each session answered.
select step, count(*) sessions from (
  select distinct on (session_id) session_id, step from public.ss_events
  where event = 'step_answer' and created_at > now() - interval '30 days'
  order by session_id, created_at desc
) last group by step order by sessions desc;

-- Inquiries by source, plan and where they came from.
select source, plan, coalesce(utm->>'for', utm->>'src', utm->>'utm_source', 'direct') as came_from, count(*)
from public.ss_inquiries where created_at > now() - interval '30 days' group by 1, 2, 3 order by 4 desc;

-- Visits and leads sent by AI answer engines (ChatGPT, Perplexity, Claude, Gemini, Copilot).
select 'visits' kind, coalesce(props->'utm'->>'ai', 'none') ai_source, count(distinct session_id) n
from public.ss_events where event in ('page_view', 'checkup_view') and created_at > now() - interval '30 days' group by 2
union all
select 'inquiries', coalesce(utm->>'ai', 'none'), count(*) from public.ss_inquiries where created_at > now() - interval '30 days' group by 2
union all
select 'checkups', coalesce(utm->>'ai', 'none'), count(*) from public.ss_growth_checks where created_at > now() - interval '30 days' group by 2
order by 1, 3 desc;
