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
  if (saved.length === 0) return starterProjects;
  const savedById = new Map(saved.map((project) => [project.id, project]));
  const seeded = starterProjects.map((project) => ({ ...project, status: savedById.get(project.id)?.status ?? project.status }));
  const custom = saved.filter((project) => !starterProjects.some((seed) => seed.id === project.id));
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
    notes: mergeById(local.notes, cloud.notes),
    projects: mergeById(local.projects, cloud.projects),
    goal: local.goal || cloud.goal || "4 hours",
    goalPlan: local.goalPlan?.started ? local.goalPlan : cloud.goalPlan?.started ? cloud.goalPlan : defaultGoalPlan(),
    review: {
      wins: local.review.wins || cloud.review.wins || "",
      blockers: local.review.blockers || cloud.review.blockers || "",
      next: local.review.next || cloud.review.next || "",
    },
    dsaDone: [...new Set([...cloud.dsaDone, ...local.dsaDone])],
  };
}

export function persistProgress(progress: ProgressSnapshot): boolean {
  const entries: Array<[string, unknown]> = [
    [STORAGE_KEYS.weeks, progress.weeks], ["devlearn-weeks", progress.weeks],
    [STORAGE_KEYS.notes, progress.notes], [STORAGE_KEYS.projects, progress.projects],
    [STORAGE_KEYS.goal, progress.goal], [STORAGE_KEYS.goalPlan, progress.goalPlan ?? defaultGoalPlan()],
    [STORAGE_KEYS.review, progress.review], [STORAGE_KEYS.dsaDone, progress.dsaDone],
  ];
  return entries.reduce((success, [key, value]) => safeSetValue(key, value) && success, true);
}
