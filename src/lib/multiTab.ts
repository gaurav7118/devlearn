/**
 * Multi-tab safety: another tab writing DevLearner localStorage must
 * refresh this tab instead of being silently overwritten by this tab's
 * next read-modify-write (last-write-wins data loss).
 *
 * Legacy progress keys reload the legacy snapshot; core roadmap keys
 * re-dispatch the core-state-applied event the roadmap UI already
 * listens to. Unrelated keys (theme, funnel flags, quotes) are ignored
 * here — theme sync is handled where the theme lives.
 */
export const LEGACY_STORAGE_KEYS = [
  "devlearn-weeks-unified-v1",
  "devlearn-notes",
  "devlearn-projects",
  "devlearn-goal",
  "devlearn-goal-plan",
  "devlearn-review",
  "devlearn-dsa-done",
  "devlearn-deleted-note-ids",
  "devlearn-deleted-project-ids",
  "devlearn-task-updated-at",
] as const;

export const CORE_STORAGE_KEYS = [
  "devlearn.profile.v1",
  "devlearn.path.v1",
  "devlearn.skillCompletions.v1",
  "devlearn.projectCompletions.v1",
  "devlearn.interviewPractice.v1",
] as const;

export type StorageKeyKind = "legacy" | "core" | null;

export const classifyStorageKey = (key: string | null): StorageKeyKind => {
  if (!key) return null;
  if ((LEGACY_STORAGE_KEYS as readonly string[]).includes(key)) return "legacy";
  if ((CORE_STORAGE_KEYS as readonly string[]).includes(key)) return "core";
  return null;
};
