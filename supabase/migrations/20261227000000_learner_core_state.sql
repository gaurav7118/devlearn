-- DevLearner Phase 2c: core state sync (learner profile, generated path,
-- skill completions, project completions, interview practice).
--
-- HOW TO RUN: paste this whole file into the Supabase dashboard SQL editor
-- (SQL Editor -> New query) and run it once. It is idempotent-ish: running
-- it again will not drop data or fail on existing objects.
--
-- Until this migration has been run, the app detects the missing table and
-- stays local-only ("Sync paused — table setup needed"); nothing breaks.
--
-- One row per user. The jsonb columns mirror the localStorage payloads in
-- src/lib/learnerPathStorage.ts; `version` is an optimistic-concurrency
-- counter the client increments on every guarded update.
-- Legacy notes / knowledge base / review sync (public.user_progress) is
-- intentionally untouched by this migration.

create table if not exists public.learner_core_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile jsonb,
  path jsonb,
  skill_completions jsonb not null default '{}'::jsonb,
  project_completions jsonb not null default '{}'::jsonb,
  interview_practice jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

alter table public.learner_core_state enable row level security;

-- Owner-only access: a signed-in user can read, create and update only
-- their own row. No delete policy: rows are removed by the auth.users
-- cascade when an account is deleted.
drop policy if exists "learner_core_state_select_own" on public.learner_core_state;
create policy "learner_core_state_select_own"
  on public.learner_core_state
  for select
  using (auth.uid() = user_id);

drop policy if exists "learner_core_state_insert_own" on public.learner_core_state;
create policy "learner_core_state_insert_own"
  on public.learner_core_state
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "learner_core_state_update_own" on public.learner_core_state;
create policy "learner_core_state_update_own"
  on public.learner_core_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
