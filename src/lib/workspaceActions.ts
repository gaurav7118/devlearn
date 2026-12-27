import type { Note, Project, ProgressSnapshot, Week } from "../types";
import { isProgressSnapshot } from "./progressStorage";
import { parseCoreState, type CoreState } from "./coreStateSync";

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

/**
 * Backup file payload. `coreState` (Phase 2c: roadmap profile, generated
 * path, skill/project completions, interview practice) is optional so
 * backups written before core sync keep their exact shape.
 */
export function createBackupPayload(
  progress: Omit<ProgressSnapshot, "goalPlan"> & { goalPlan?: ProgressSnapshot["goalPlan"] },
  exportedAt: string,
  coreState?: CoreState,
) {
  return {
    curriculumVersion: 1,
    ...progress,
    ...(coreState ? { coreState } : {}),
    exportedAt,
  };
}

export type ParsedBackup = ProgressSnapshot & { coreState?: CoreState };

export function parseBackupPayload(raw: string): ParsedBackup {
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
  // Core state is additive: old backups have none, and an invalid
  // coreState is ignored rather than failing the whole import.
  const coreState = parseCoreState((parsed as Record<string, unknown>).coreState);
  const { coreState: _ignored, ...progress } = parsed as ProgressSnapshot & {
    coreState?: unknown;
  };
  return {
    ...progress,
    deletedNoteIds: parsed.deletedNoteIds ?? [],
    deletedProjectIds: parsed.deletedProjectIds ?? [],
    taskUpdatedAt: parsed.taskUpdatedAt ?? {},
    ...(coreState ? { coreState } : {}),
  };
}
