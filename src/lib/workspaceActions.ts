import type { Note, Project, ProgressSnapshot, Week } from "../types";
import { isProgressSnapshot } from "./progressStorage";

export function toggleWeekTask(weeks: Week[], weekNumber: number, taskId: string): Week[] {
  return weeks.map((week) => week.week === weekNumber
    ? { ...week, tasks: week.tasks.map((task) => task.id === taskId ? { ...task, done: !task.done } : task) }
    : week);
}

export function createNote(input: { id: string; title: string; body: string; category: string; date: string }): Note {
  return { ...input, title: input.title.trim(), body: input.body.trim() };
}

export function createProject(input: { id: string; name: string; description: string; stack: string }): Project {
  return { ...input, name: input.name.trim(), description: input.description.trim(), stack: input.stack.trim(), status: "Planned" };
}

export function createBackupPayload(progress: Omit<ProgressSnapshot, "goalPlan"> & { goalPlan?: ProgressSnapshot["goalPlan"] }, exportedAt: string) {
  return { curriculumVersion: 1, ...progress, exportedAt };
}

export function parseBackupPayload(raw: string): ProgressSnapshot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || (parsed as Record<string, unknown>).curriculumVersion !== 1) {
    throw new Error("This backup version is not supported.");
  }
  if (!isProgressSnapshot(parsed)) {
    throw new Error("The backup is incomplete or contains invalid progress data.");
  }
  return {
    ...parsed,
    deletedNoteIds: parsed.deletedNoteIds ?? [],
    deletedProjectIds: parsed.deletedProjectIds ?? [],
    taskUpdatedAt: parsed.taskUpdatedAt ?? {},
  };
}
