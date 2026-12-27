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

export type WeeklySession = { label: string; minutes: number };

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Split the weekly target into sessions that sum exactly to the goal.
 * Chosen study days get one session each; otherwise three flexible
 * sessions (learn / build / test) share the week. Minutes are integers
 * and any remainder lands in the final session, so the displayed plan
 * never quietly totals less than the learner committed to.
 */
export const weeklySessionSplit = (
  weeklyHours: number | null | undefined,
  studyDays?: number[],
): WeeklySession[] => {
  if (!weeklyHours || weeklyHours <= 0) return [];
  const totalMinutes = Math.round(weeklyHours * 60);
  const days = [...new Set((studyDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  const labels = days.length
    ? days.map((day) => DAY_NAMES[day])
    : ["Session 1 · learn the concept", "Session 2 · implement the core task", "Session 3 · test, improve and document"];
  const weights = days.length ? labels.map(() => 1 / labels.length) : [0.3, 0.4, 0.3];
  let allocated = 0;
  return labels.map((label, index) => {
    const minutes =
      index === labels.length - 1
        ? totalMinutes - allocated
        : Math.round(totalMinutes * weights[index]);
    allocated += minutes;
    return { label, minutes };
  });
};

export const formatSessionMinutes = (minutes: number): string => {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};
