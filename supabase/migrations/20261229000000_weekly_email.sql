-- DevLearner weekly email nudge: opt-in preference + send log.
--
-- HOW TO RUN (Gaurav, Supabase dashboard):
--   1. SQL Editor -> New query -> paste this file -> Run. Idempotent.
--   2. Deploy supabase/functions/weekly-email/ (see that file's header
--      for exact name, secrets and JWT-verification setting).
--   3. Schedule the Monday run with supabase/weekly-email-cron.sql
--      (separate file; contains placeholders only you fill in).
--
-- Until this migration has run, Settings detects the missing table
-- and says the preference cannot be saved yet; nothing breaks and no
-- email is sent. Sending additionally stays off until the Edge
-- Function kill switch (WEEKLY_EMAIL_ENABLED) is flipped.
--
-- What this migration does:
--   * email_preferences: one row per user, owner-only RLS. The
--     unsubscribe_token_hash is written by the Edge Function (service
--     role) at send time; clients never read or write it.
--   * email_send_log: service-role only (RLS on, no client policies).
--     Unique (user_id, week_key) makes a re-run unable to double-send.
--   * delete_my_data() now also removes both tables' rows for the
--     caller (account deletion coverage). Re-running this file is how
--     the updated function reaches production.

create table if not exists public.email_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  weekly_nudge boolean not null default false,
  confirmed_at timestamptz,
  unsubscribe_token_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.email_preferences enable row level security;

-- Owner-only access. Delete-own is included so a user can withdraw
-- the preference row entirely (and as a deletion fallback); the
-- normal unsubscribe path is weekly_nudge = false via update.
drop policy if exists "email_preferences_select_own" on public.email_preferences;
create policy "email_preferences_select_own"
  on public.email_preferences
  for select
  using (auth.uid() = user_id);

drop policy if exists "email_preferences_insert_own" on public.email_preferences;
create policy "email_preferences_insert_own"
  on public.email_preferences
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "email_preferences_update_own" on public.email_preferences;
create policy "email_preferences_update_own"
  on public.email_preferences
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "email_preferences_delete_own" on public.email_preferences;
create policy "email_preferences_delete_own"
  on public.email_preferences
  for delete
  using (auth.uid() = user_id);

create table if not exists public.email_send_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- ISO week key in Asia/Kolkata, e.g. 2027-W01.
  week_key text not null,
  status text not null default 'sending'
    check (status in ('sending', 'sent', 'failed')),
  resend_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_key)
);

-- Service-role only: RLS enabled with no policies means anon and
-- authenticated clients can neither read nor write the log.
alter table public.email_send_log enable row level security;

-- Account deletion: extend delete_my_data() to cover the new tables.
-- Guarded so this file also works before/without the older tables.
create or replace function public.delete_my_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  delete from public.learner_core_state where user_id = uid;
  if to_regclass('public.user_progress') is not null then
    execute 'delete from public.user_progress where user_id = $1' using uid;
  end if;
  if to_regclass('public.email_preferences') is not null then
    execute 'delete from public.email_preferences where user_id = $1' using uid;
  end if;
  if to_regclass('public.email_send_log') is not null then
    execute 'delete from public.email_send_log where user_id = $1' using uid;
  end if;
end;
$$;

revoke all on function public.delete_my_data() from public;
grant execute on function public.delete_my_data() to authenticated;
