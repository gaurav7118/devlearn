import { unifiedWeeks } from "../data/unifiedCurriculum";
import { starterNotes, starterProjects } from "../data/seedData";
import { defaultGoalPlan } from "./date";
import type { GoalPlan, Note, ProgressSnapshot, Project, Week } from "../types";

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

export function loadProjects(): Project[] {
  const saved = loadValue<Project[]>(STORAGE_KEYS.projects, []);
  const deleted = new Set(loadValue<string[]>(STORAGE_KEYS.deletedProjectIds, []));
  const savedById = new Map(saved.map((project) => [project.id, project]));
  const seeded = starterProjects
    .filter((project) => !deleted.has(project.id))
    .map((project) => ({ ...project, status: savedById.get(project.id)?.status ?? project.status }));
  const custom = saved.filter((project) => !deleted.has(project.id) && !starterProjects.some((seed) => seed.id === project.id));
  return [...seeded, ...custom];
}

export function readLocalProgress(): ProgressSnapshot {
  return {
    weeks: loadWeeks(STORAGE_KEYS.weeks, unifiedWeeks),
    notes: loadValue<Note[]>(STORAGE_KEYS.notes, starterNotes),
    projects: loadProjects(),
    goal: loadValue(STORAGE_KEYS.goal, "4 hours"),
    goalPlan: loadValue<GoalPlan>(STORAGE_KEYS.goalPlan, defaultGoalPlan()),
    review: loadValue(STORAGE_KEYS.review, { wins: "", blockers: "", next: "" }),
    dsaDone: loadValue<string[]>(STORAGE_KEYS.dsaDone, []),
    deletedNoteIds: loadValue<string[]>(STORAGE_KEYS.deletedNoteIds, []),
    deletedProjectIds: loadValue<string[]>(STORAGE_KEYS.deletedProjectIds, []),
  };
}

function mergeById<T extends { id: string }>(preferred: T[], fallback: T[]): T[] {
  const items = new Map<string, T>();
  [...fallback, ...preferred].forEach((item) => items.set(item.id, { ...items.get(item.id), ...item }));
  return [...items.values()];
}

export function mergeProgress(local: ProgressSnapshot, cloud: ProgressSnapshot): ProgressSnapshot {
  const weeks = unifiedWeeks.map((week) => {
    const localWeek = local.weeks.find((item) => item.week === week.week);
    const cloudWeek = cloud.weeks.find((item) => item.week === week.week);
    const completedIds = new Set([...(localWeek?.tasks ?? []), ...(cloudWeek?.tasks ?? [])].filter((task) => task.done).map((task) => task.id));
    return { ...week, tasks: week.tasks.map((task) => ({ ...task, done: completedIds.has(task.id) })) };
  });
  return {
    weeks,
    notes: mergeById(local.notes, cloud.notes).filter((item) => !new Set([...(local.deletedNoteIds ?? []), ...(cloud.deletedNoteIds ?? [])]).has(item.id)),
    projects: mergeById(local.projects, cloud.projects).filter((item) => !new Set([...(local.deletedProjectIds ?? []), ...(cloud.deletedProjectIds ?? [])]).has(item.id)),
    goal: local.goal || cloud.goal || "4 hours",
    goalPlan: local.goalPlan?.started ? local.goalPlan : cloud.goalPlan?.started ? cloud.goalPlan : defaultGoalPlan(),
    review: {
      wins: local.review.wins || cloud.review.wins || "",
      blockers: local.review.blockers || cloud.review.blockers || "",
      next: local.review.next || cloud.review.next || "",
    },
    dsaDone: [...new Set([...cloud.dsaDone, ...local.dsaDone])],
    deletedNoteIds: [...new Set([...(cloud.deletedNoteIds ?? []), ...(local.deletedNoteIds ?? [])])],
    deletedProjectIds: [...new Set([...(cloud.deletedProjectIds ?? []), ...(local.deletedProjectIds ?? [])])],
  };
}

export function persistProgress(progress: ProgressSnapshot): boolean {
  const entries: Array<[string, unknown]> = [
    [STORAGE_KEYS.weeks, progress.weeks], ["devlearn-weeks", progress.weeks],
    [STORAGE_KEYS.notes, progress.notes], [STORAGE_KEYS.projects, progress.projects],
    [STORAGE_KEYS.goal, progress.goal], [STORAGE_KEYS.goalPlan, progress.goalPlan ?? defaultGoalPlan()],
    [STORAGE_KEYS.review, progress.review], [STORAGE_KEYS.dsaDone, progress.dsaDone],
    [STORAGE_KEYS.deletedNoteIds, progress.deletedNoteIds ?? []], [STORAGE_KEYS.deletedProjectIds, progress.deletedProjectIds ?? []],
  ];
  return entries.reduce((success, [key, value]) => safeSetValue(key, value) && success, true);
}
