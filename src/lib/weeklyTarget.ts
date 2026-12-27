import type { LearnerProfile } from "../types";

/**
 * Single source of truth for the weekly learning target (Phase 2d).
 * The learner profile's weeklyHours wins everywhere (sidebar, dashboard,
 * settings, weekly review). The legacy free-text goal ("4 hours") is
 * only a fallback for learners without a profile yet — it is never
 * preset, so no target honestly reads "Not set yet".
 */

export const WEEKLY_HOUR_OPTIONS = [2, 3, 4, 5, 6, 8, 12] as const;

/** Parse a legacy goal label like "4 hours" / "5 hrs/week". Null if none. */
export const parseWeeklyGoal = (goal: string | null | undefined): number | null => {
  if (!goal) return null;
  const match = /(\d+(?:\.\d+)?)/.exec(goal);
  if (!match) return null;
  const hours = Number(match[1]);
  return Number.isFinite(hours) && hours > 0 ? hours : null;
};

export const weeklyTargetHours = (
  profileHours: number | null | undefined,
  legacyGoal?: string | null,
): number | null =>
  typeof profileHours === "number" && profileHours > 0
    ? profileHours
    : parseWeeklyGoal(legacyGoal);

export const weeklyTargetLabel = (
  profileHours: number | null | undefined,
  legacyGoal?: string | null,
): string => {
  const hours = weeklyTargetHours(profileHours, legacyGoal);
  if (hours === null) return "Not set yet";
  return `${hours} hour${hours === 1 ? "" : "s"}`;
};

/** Value for the weekly-review goal <select> ("" = Not set yet). */
export const weeklyGoalSelectValue = (
  profileHours: number | null | undefined,
  legacyGoal?: string | null,
): string => {
  const hours = weeklyTargetHours(profileHours, legacyGoal);
  return hours === null ? "" : `${hours} hours`;
};

/** Profile copy with a new weekly target; null profile stays null. */
export const withWeeklyHours = (
  profile: LearnerProfile | null,
  hours: number,
  now: string,
): LearnerProfile | null =>
  profile && hours > 0 ? { ...profile, weeklyHours: hours, updatedAt: now } : null;
