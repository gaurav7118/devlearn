-- DevLearner weekly email schedule: Mondays 09:00 IST.
--
-- HOW TO RUN (Gaurav, Supabase dashboard SQL Editor) — only after:
--   1. supabase/migrations/20261229000000_weekly_email.sql has run, and
--   2. the weekly-email Edge Function is deployed with its secrets.
-- Replace the two placeholders below, then paste and Run. Idempotent:
-- re-running replaces the existing job of the same name.
--
--   <PROJECT_REF>          your Supabase project ref (the subdomain of
--                          your project URL, also in Settings -> General)
--   <WEEKLY_EMAIL_CRON_SECRET>  the exact secret value you set in the
--                          Edge Function secrets. It lives only in this
--                          dashboard query / cron job, never in the repo.
--
-- 09:00 Asia/Kolkata = 03:30 UTC, so the cron expression is
-- '30 3 * * 1' (minute hour day-of-month month day-of-week=Mon, UTC).
-- pg_cron schedules run in UTC.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Remove any previous version of this job before (re)scheduling.
select cron.unschedule('devlearner-weekly-email')
where exists (select 1 from cron.job where jobname = 'devlearner-weekly-email');

select cron.schedule(
  'devlearner-weekly-email',
  '30 3 * * 1',
  $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/weekly-email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', '<WEEKLY_EMAIL_CRON_SECRET>'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

-- To pause sending without touching the function kill switch:
--   select cron.unschedule('devlearner-weekly-email');
-- To inspect recent runs:
--   select * from cron.job_run_details
--   where jobid = (select jobid from cron.job where jobname = 'devlearner-weekly-email')
--   order by start_time desc limit 5;
