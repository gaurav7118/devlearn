-- DevLearner Batch 4b: self-service account/data deletion support.
--
-- HOW TO RUN (Gaurav, Supabase dashboard):
--   1. SQL Editor -> New query -> paste this file -> Run. Idempotent.
--   2. Deploy the Edge Function in supabase/functions/delete-account/
--      (Edge Functions -> Deploy new function -> name: delete-account,
--      paste index.ts). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are
--      provided to Edge Functions automatically; never put the service
--      role key in the app or repo.
--   3. Test with a throwaway account: Settings -> Delete account.
--
-- What this migration does:
--   * Adds owner-only DELETE policies so a signed-in user can remove
--     their own synced rows even if the Edge Function is unavailable.
--   * Adds delete_my_data() RPC (security definer, auth.uid() scoped)
--     deleting learner_core_state + user_progress for the caller.
--     The auth user itself can only be deleted by the Edge Function
--     (service role) or the dashboard.
--   * user_progress may not exist in every environment; guarded.

-- learner_core_state: owner delete
drop policy if exists "learner_core_state_delete_own" on public.learner_core_state;
create policy "learner_core_state_delete_own"
  on public.learner_core_state
  for delete
  using (auth.uid() = user_id);

-- user_progress (legacy sync): owner delete, if the table exists.
-- NOTE: also verify its SELECT/INSERT/UPDATE policies are owner-only
-- (auth.uid() = user_id) in Authentication -> Policies.
do $$
begin
  if to_regclass('public.user_progress') is not null then
    execute 'alter table public.user_progress enable row level security';
    execute 'drop policy if exists "user_progress_delete_own" on public.user_progress';
    execute 'create policy "user_progress_delete_own" on public.user_progress for delete using (auth.uid() = user_id)';
  end if;
end $$;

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
end;
$$;

revoke all on function public.delete_my_data() from public;
grant execute on function public.delete_my_data() to authenticated;
