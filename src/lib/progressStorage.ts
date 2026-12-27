import { unifiedWeeks } from "../data/legacyWeeks";
import { starterProjects } from "../data/seedData";
import { defaultGoalPlan } from "./date";
import type { GoalPlan, Note, ProgressSnapshot, Project, Week } from "../types";
import { boundedStringArray, isBoundedString, isRecord } from "./payloadValidation";

export const STORAGE_KEYS = {
  weeks: "devlearn-weeks-unified-v1",
  notes: "devlearn-notes",
  projects: "devlearn-projects",
  goal: "devlearn-goal",
  goalPlan: "devlearn-goal-plan",
  review: "devlearn-review",
  dsaDone: "devlearn-dsa-done",
  dailyQuote: "devlearn-daily-quote",
  deletedNoteIds: "devlearn-deleted-note-ids",
  deletedProjectIds: "devlearn-deleted-project-ids",
  taskUpdatedAt: "devlearn-task-updated-at",
} as const;

export function loadValue<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function safeSetValue(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Private browsing, disabled storage and quota limits must not crash the app.
    return false;
  }
}

export function loadWeeks(key = "devlearn-weeks", seed: Week[] = unifiedWeeks): Week[] {
  const saved = loadValue<Week[] | null>(key, null);
  if (!saved) return seed;
  return seed.map((week) => {
    const previousWeek = saved.find((item) => item.week === week.week);
    const completedTasks = new Map((previousWeek?.tasks ?? []).map((task) => [task.id, task.done]));
    return { ...week, tasks: week.tasks.map((task) => ({ ...task, done: completedTasks.get(task.id) ?? false })) };
  });
}

/** Drop malformed/oversized legacy records instead of crashing on them. */
export function sanitizeNotes(value: unknown): Note[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 5000).filter((note): note is Note =>
    isRecord(note) &&
    isBoundedString(note.id, 128) && isBoundedString(note.title, 500) &&
    isBoundedString(note.category, 128) && isBoundedString(note.body, 50000) &&
    isBoundedString(note.date, 64));
}

export function sanitizeProjects(value: unknown): Project[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 1000).filter((project): project is Project =>
    isRecord(project) &&
    isBoundedString(project.id, 128) && isBoundedString(project.name, 500) &&
    isBoundedString(project.description, 10000) && isBoundedString(project.status, 64) &&
    isBoundedString(project.stack, 500));
}

export function loadProjects(): Project[] {
  // Fresh visitors start empty: starter projects are never inherited as if
  // they were the visitor's own. Existing users have their projects persisted
  // (seed copies included), so saved data is returned as-is; a saved record
  // that only carries a status for a starter id is hydrated from the seed.
  const savedRaw = loadValue<unknown>(STORAGE_KEYS.projects, null);
  if (!Array.isArray(savedRaw)) return [];
  // Keep full records plus legacy partial records (starter status-only,
  // or custom name/status) that hydration below completes; drop the rest.
  const saved = savedRaw.slice(0, 1000).filter((project): project is Project =>
    isRecord(project) && isBoundedString(project.id, 128) &&
    (sanitizeProjects([project]).length === 1 ||
      isBoundedString(project.status, 64) || isBoundedString(project.name, 500)));
  const deleted = new Set(loadValue<string[]>(STORAGE_KEYS.deletedProjectIds, []));
  return saved
    .filter((project) => !deleted.has(project.id))
    .map((project) => {
      const seed = starterProjects.find((item) => item.id === project.id);
      return seed && !project.name ? { ...seed, status: project.status ?? seed.status } : project;
    });
}

export function readLocalProgress(): ProgressSnapshot {
  return {
    weeks: loadWeeks(STORAGE_KEYS.weeks, unifiedWeeks),
    notes: sanitizeNotes(loadValue<unknown>(STORAGE_KEYS.notes, [])),
    projects: loadProjects(),
    goal: (() => { const g = loadValue<unknown>(STORAGE_KEYS.goal, ""); return isBoundedString(g, 2000) ? g : ""; })(),
    goalPlan: loadValue<GoalPlan>(STORAGE_KEYS.goalPlan, defaultGoalPlan()),
    review: (() => { const r = loadValue<unknown>(STORAGE_KEYS.review, null); return isRecord(r) && isBoundedString(r.wins, 10000) && isBoundedString(r.blockers, 10000) && isBoundedString(r.next, 10000) ? { wins: r.wins, blockers: r.blockers, next: r.next } : { wins: "", blockers: "", next: "" }; })(),
    dsaDone: boundedStringArray(loadValue<unknown>(STORAGE_KEYS.dsaDone, []), 5000, 128) ?? [],
    deletedNoteIds: boundedStringArray(loadValue<unknown>(STORAGE_KEYS.deletedNoteIds, []), 5000, 128) ?? [],
    deletedProjectIds: boundedStringArray(loadValue<unknown>(STORAGE_KEYS.deletedProjectIds, []), 5000, 128) ?? [],
    taskUpdatedAt: loadValue<Record<string, string>>(STORAGE_KEYS.taskUpdatedAt, {}),
  };
}

function mergeTimestampMaps(local: Record<string, string> = {}, cloud: Record<string, string> = {}): Record<string, string> {
  const merged = { ...cloud };
  Object.entries(local).forEach(([id, timestamp]) => {
    if (!merged[id] || Date.parse(timestamp) >= Date.parse(merged[id])) merged[id] = timestamp;
  });
  return merged;
}

function mergeById<T extends { id: string }>(preferred: T[], fallback: T[]): T[] {
  const items = new Map<string, T>();
  [...fallback, ...preferred].forEach((item) => items.set(item.id, { ...items.get(item.id), ...item }));
  return [...items.values()];
}

/** Empty legacy snapshot (account-switch "load account" with no cloud row). */
export function emptyProgressSnapshot(): ProgressSnapshot {
  return {
    weeks: unifiedWeeks,
    notes: [],
    projects: [],
    goal: "",
    goalPlan: defaultGoalPlan(),
    review: { wins: "", blockers: "", next: "" },
    dsaDone: [],
    deletedNoteIds: [],
    deletedProjectIds: [],
    taskUpdatedAt: {},
  };
}

/** True when a legacy snapshot carries user data worth protecting. */
export function hasMeaningfulProgress(snapshot: ProgressSnapshot): boolean {
  return Boolean(
    snapshot.notes.length ||
    snapshot.projects.length ||
    snapshot.goal.trim() ||
    snapshot.goalPlan?.started ||
    snapshot.review.wins.trim() ||
    snapshot.review.blockers.trim() ||
    snapshot.review.next.trim() ||
    snapshot.dsaDone.length ||
    (snapshot.deletedNoteIds?.length ?? 0) ||
    (snapshot.deletedProjectIds?.length ?? 0) ||
    Object.keys(snapshot.taskUpdatedAt ?? {}).length ||
    snapshot.weeks.some((week) => week.tasks.some((task) => task.done)),
  );
}

export function mergeProgress(local: ProgressSnapshot, cloud: ProgressSnapshot): ProgressSnapshot {
  const weeks = unifiedWeeks.map((week) => {
    const localWeek = local.weeks.find((item) => item.week === week.week);
    const cloudWeek = cloud.weeks.find((item) => item.week === week.week);
    return { ...week, tasks: week.tasks.map((task) => {
      const localTask = localWeek?.tasks.find((item) => item.id === task.id);
      const cloudTask = cloudWeek?.tasks.find((item) => item.id === task.id);
      const localAt = local.taskUpdatedAt?.[task.id];
      const cloudAt = cloud.taskUpdatedAt?.[task.id];
      let done = Boolean(localTask?.done || cloudTask?.done);
      if (localAt && cloudAt) done = Date.parse(localAt) >= Date.parse(cloudAt) ? Boolean(localTask?.done) : Boolean(cloudTask?.done);
      else if (localAt) done = Boolean(localTask?.done);
      else if (cloudAt) done = Boolean(cloudTask?.done);
      return { ...task, done };
    }) };
  });
  return {
    weeks,
    notes: mergeById(local.notes, cloud.notes).filter((item) => !new Set([...(local.deletedNoteIds ?? []), ...(cloud.deletedNoteIds ?? [])]).has(item.id)),
    projects: mergeById(local.projects, cloud.projects).filter((item) => !new Set([...(local.deletedProjectIds ?? []), ...(cloud.deletedProjectIds ?? [])]).has(item.id)),
    goal: local.goal || cloud.goal || "",
    goalPlan: local.goalPlan?.started ? local.goalPlan : cloud.goalPlan?.started ? cloud.goalPlan : defaultGoalPlan(),
    review: {
      wins: local.review.wins || cloud.review.wins || "",
      blockers: local.review.blockers || cloud.review.blockers || "",
      next: local.review.next || cloud.review.next || "",
    },
    dsaDone: [...new Set([...cloud.dsaDone, ...local.dsaDone])],
    deletedNoteIds: [...new Set([...(cloud.deletedNoteIds ?? []), ...(local.deletedNoteIds ?? [])])],
    deletedProjectIds: [...new Set([...(cloud.deletedProjectIds ?? []), ...(local.deletedProjectIds ?? [])])],
    taskUpdatedAt: mergeTimestampMaps(local.taskUpdatedAt, cloud.taskUpdatedAt),
  };
}

export function persistProgress(progress: ProgressSnapshot): boolean {
  const entries: Array<[string, unknown]> = [
    [STORAGE_KEYS.weeks, progress.weeks], ["devlearn-weeks", progress.weeks],
    [STORAGE_KEYS.notes, progress.notes], [STORAGE_KEYS.projects, progress.projects],
    [STORAGE_KEYS.goal, progress.goal], [STORAGE_KEYS.goalPlan, progress.goalPlan ?? defaultGoalPlan()],
    [STORAGE_KEYS.review, progress.review], [STORAGE_KEYS.dsaDone, progress.dsaDone],
    [STORAGE_KEYS.deletedNoteIds, progress.deletedNoteIds ?? []], [STORAGE_KEYS.deletedProjectIds, progress.deletedProjectIds ?? []],
    [STORAGE_KEYS.taskUpdatedAt, progress.taskUpdatedAt ?? {}],
  ];
  return entries.reduce((success, [key, value]) => safeSetValue(key, value) && success, true);
}


export function isProgressSnapshot(value: unknown): value is ProgressSnapshot {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const isStringArray = (items: unknown) => Array.isArray(items) && items.every((item) => typeof item === "string");
  const isRecord = (item: unknown) => Boolean(item) && typeof item === "object" && !Array.isArray(item);
  if (!Array.isArray(data.weeks) || !Array.isArray(data.notes) || !Array.isArray(data.projects)) return false;
  if (typeof data.goal !== "string" || !isRecord(data.review) || !isStringArray(data.dsaDone)) return false;
  const review = data.review as Record<string, unknown>;
  if (typeof review.wins !== "string" || typeof review.blockers !== "string" || typeof review.next !== "string") return false;
  if (!data.weeks.every((week) => {
    if (!isRecord(week)) return false;
    const item = week as Record<string, unknown>;
    return typeof item.week === "number" && typeof item.title === "string" && Array.isArray(item.tasks) &&
      item.tasks.every((task) => isRecord(task) && typeof (task as Record<string, unknown>).id === "string" &&
        typeof (task as Record<string, unknown>).title === "string" && typeof (task as Record<string, unknown>).done === "boolean");
  })) return false;
  if (!data.notes.every((note) => isRecord(note) && ["id", "title", "category", "body", "date"].every((key) => typeof (note as Record<string, unknown>)[key] === "string"))) return false;
  if (!data.projects.every((project) => isRecord(project) && ["id", "name", "description", "status", "stack"].every((key) => typeof (project as Record<string, unknown>)[key] === "string"))) return false;
  if (data.deletedNoteIds !== undefined && !isStringArray(data.deletedNoteIds)) return false;
  if (data.deletedProjectIds !== undefined && !isStringArray(data.deletedProjectIds)) return false;
  if (data.taskUpdatedAt !== undefined) {
    if (!isRecord(data.taskUpdatedAt)) return false;
    const timestamps = data.taskUpdatedAt as Record<string, unknown>;
    if (!Object.values(timestamps).every((item) => typeof item === "string")) return false;
  }
  if (data.goalPlan !== undefined && (!isRecord(data.goalPlan) ||
    typeof (data.goalPlan as Record<string, unknown>).started !== "boolean" ||
    typeof (data.goalPlan as Record<string, unknown>).startDate !== "string" ||
    typeof (data.goalPlan as Record<string, unknown>).targetDate !== "string")) return false;
  return true;
}

export function mergeBackupProgress(backup: ProgressSnapshot, current: ProgressSnapshot): ProgressSnapshot {
  // A backup is additive: its historical deletion markers must not delete
  // records that currently exist on this device.
  return mergeProgress({ ...backup, deletedNoteIds: [], deletedProjectIds: [] }, current);
}

/** True for DevLearner-owned localStorage keys (current + legacy names). */
export const isDevLearnerStorageKey = (key: string): boolean =>
  key.startsWith("devlearn") || key.startsWith("devlearner");

/**
 * Remove every DevLearner local record from this browser. Cloud-synced
 * data is untouched (sign out first, or request account deletion), and
 * unrelated site storage is never removed.
 */
export const clearLocalDevLearnerData = (): number => {
  try {
    const keys = Object.keys(localStorage).filter(isDevLearnerStorageKey);
    keys.forEach((key) => localStorage.removeItem(key));
    return keys.length;
  } catch {
    return 0;
  }
};
