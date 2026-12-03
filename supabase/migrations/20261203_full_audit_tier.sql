-- Applied to bygone-dev on Dec 3 as migration "ss_full_audit_tier": adds the $1,000 Full audit plan id.
alter table public.ss_growth_checks drop constraint ss_growth_checks_recommended_plan_check,
  add constraint ss_growth_checks_recommended_plan_check check (recommended_plan = any (array['none','focus','snapshot','focused','full','month']));
alter table public.ss_inquiries drop constraint ss_inquiries_plan_check,
  add constraint ss_inquiries_plan_check check (plan = any (array['unsure','focus','snapshot','focused','full','month']));
