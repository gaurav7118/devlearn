import type { GeneratedPath } from "./pathEngine";

/**
 * Deep validation + versioned migration for every persisted payload
 * (profile, generated path, core sync state, legacy progress, backups).
 *
 * Rules:
 * - Never trust shape: types, ranges, array sizes and string lengths are
 *   all checked, so a corrupt or hostile payload (bad sync row, hand-edited
 *   backup, storage bit-rot) degrades to a safe fallback instead of
 *   crashing the app in a loop.
 * - Unknown ids are dropped when a known-id set is supplied; without one
 *   they are kept (forward compatibility with newer curricula).
 * - Migrations are explicit and versioned: migratePayload upgrades old
 *   shapes step by step and reports what it did. Unmigratable input
 *   returns ok:false with the raw value preserved, so callers can keep it
 *   for export/support instead of silently destroying it.
 */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isBoundedString = (value: unknown, maxLength: number): value is string =>
  typeof value === "string" && value.length <= maxLength;

export const isFiniteInRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

export const isDateKey = (value: unknown): value is string => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

export const isTimestamp = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 64 && !Number.isNaN(Date.parse(value));

/** String array with size/length caps; null when the shape is wrong. */
export const boundedStringArray = (
  value: unknown,
  maxItems: number,
  maxLength: number,
  knownIds?: ReadonlySet<string>,
): string[] | null => {
  if (!Array.isArray(value) || value.length > maxItems) return null;
  const out: string[] = [];
  for (const item of value) {
    if (!isBoundedString(item, maxLength) || item === "") return null;
    if (knownIds && !knownIds.has(item)) continue; // unknown id: drop, don't fail
    if (!out.includes(item)) out.push(item);
  }
  return out;
};

const MAX_WEEKS = 260;
const MAX_ITEMS_PER_WEEK = 100;
const MAX_IDS = 1000;

/**
 * Deep-validate a generated path. Returns a normalised copy (unknown
 * fields dropped) or null. profileSnapshot is shape-checked here and
 * fully validated by the caller via parseLearnerProfile.
 */
export const validateGeneratedPath = (value: unknown): GeneratedPath | null => {
  if (!isRecord(value)) return null;
  if (!Number.isInteger(value.version) || (value.version as number) < 1) return null;
  if (!isBoundedString(value.graphVersion, 64) || value.graphVersion === "") return null;
  if (!isBoundedString(value.goalId, 128) || value.goalId === "") return null;
  if (!isBoundedString(value.templateId, 128)) return null;
  if (value.depthPreference !== "core" && value.depthPreference !== "depth") return null;
  if (!isRecord(value.profileSnapshot)) return null;
  if (!isDateKey(value.startDate) || !isDateKey(value.estimatedEndDate)) return null;
  if (!Number.isInteger(value.totalWeeks) || !isFiniteInRange(value.totalWeeks, 0, MAX_WEEKS)) return null;
  if (!isFiniteInRange(value.totalHours, 0, 100000)) return null;
  if (!isFiniteInRange(value.weeklyHours, 1, 20)) return null;
  if (typeof value.fitsTimeline !== "boolean") return null;
  if (!isFiniteInRange(value.requiredWeeklyHours, 0, 1000)) return null;
  const skillIds = boundedStringArray(value.skillIds, MAX_IDS, 128);
  const projectIds = boundedStringArray(value.projectIds, MAX_IDS, 128);
  const completedSkillIds = boundedStringArray(value.completedSkillIds ?? [], MAX_IDS, 128);
  const completedProjectIds = boundedStringArray(value.completedProjectIds ?? [], MAX_IDS, 128);
  const messages = boundedStringArray(value.messages ?? [], 100, 1000);
  if (!skillIds || !projectIds || !completedSkillIds || !completedProjectIds || !messages) return null;
  if (!Array.isArray(value.weeks) || value.weeks.length > MAX_WEEKS) return null;
  const weeks: GeneratedPath["weeks"] = [];
  for (const week of value.weeks) {
    if (!isRecord(week)) return null;
    if (!Number.isInteger(week.weekIndex) || !isFiniteInRange(week.weekIndex, 0, MAX_WEEKS)) return null;
    if (!isDateKey(week.startDate)) return null;
    if (!isFiniteInRange(week.hours, 0, 200)) return null;
    const weekSkillIds = boundedStringArray(week.skillIds, MAX_ITEMS_PER_WEEK, 128);
    const weekProjectIds = boundedStringArray(week.projectIds, MAX_ITEMS_PER_WEEK, 128);
    if (!weekSkillIds || !weekProjectIds) return null;
    if (!Array.isArray(week.items) || week.items.length > MAX_ITEMS_PER_WEEK) return null;
    const items: GeneratedPath["weeks"][number]["items"] = [];
    for (const item of week.items) {
      if (!isRecord(item)) return null;
      if (item.kind !== "skill" && item.kind !== "project") return null;
      if (!isBoundedString(item.id, 128) || item.id === "") return null;
      if (!isFiniteInRange(item.hours, 0, 200)) return null;
      items.push({ kind: item.kind, id: item.id, hours: item.hours });
    }
    weeks.push({
      weekIndex: week.weekIndex as number,
      startDate: week.startDate,
      items,
      skillIds: weekSkillIds,
      projectIds: weekProjectIds,
      hours: week.hours,
    });
  }
  const skipped: GeneratedPath["skipped"] = [];
  if (value.skipped !== undefined) {
    if (!Array.isArray(value.skipped) || value.skipped.length > MAX_IDS) return null;
    for (const entry of value.skipped) {
      if (!isRecord(entry) || !isBoundedString(entry.skillId, 128) || !isBoundedString(entry.reason, 1000)) return null;
      skipped.push({ skillId: entry.skillId, reason: entry.reason });
    }
  }
  const trimmed: GeneratedPath["trimmed"] = [];
  if (value.trimmed !== undefined) {
    if (!Array.isArray(value.trimmed) || value.trimmed.length > MAX_IDS) return null;
    for (const entry of value.trimmed) {
      if (!isRecord(entry)) return null;
      if (entry.kind !== "skill" && entry.kind !== "project") return null;
      if (!isBoundedString(entry.id, 128) || !isBoundedString(entry.reason, 1000)) return null;
      trimmed.push({ kind: entry.kind, id: entry.id, reason: entry.reason });
    }
  }
  return {
    version: value.version as number,
    graphVersion: value.graphVersion,
    goalId: value.goalId,
    templateId: value.templateId,
    depthPreference: value.depthPreference,
    profileSnapshot: value.profileSnapshot as GeneratedPath["profileSnapshot"],
    startDate: value.startDate,
    estimatedEndDate: value.estimatedEndDate,
    totalWeeks: value.totalWeeks as number,
    totalHours: value.totalHours,
    weeklyHours: value.weeklyHours,
    fitsTimeline: value.fitsTimeline,
    requiredWeeklyHours: value.requiredWeeklyHours,
    weeks,
    skillIds,
    projectIds,
    completedSkillIds,
    completedProjectIds,
    skipped,
    trimmed,
    messages,
  };
};

export type PayloadKind = "profile" | "path" | "core" | "backup";

export type MigrationResult = {
  ok: boolean;
  /** Upgraded payload when ok; null otherwise. */
  value: Record<string, unknown> | null;
  fromVersion: number | null;
  issues: string[];
  /** Original input, always preserved for export/support on failure. */
  preservedRaw: unknown;
};

const CURRENT_VERSION: Record<PayloadKind, number> = {
  profile: 1,
  path: 1,
  core: 1,
  backup: 1,
};

/**
 * Versioned migration harness. Each step upgrades one version; add new
 * steps here when a payload shape changes instead of scattering
 * compatibility checks through parsers.
 */
export const migratePayload = (kind: PayloadKind, value: unknown): MigrationResult => {
  const fail = (issues: string[], fromVersion: number | null = null): MigrationResult => ({
    ok: false, value: null, fromVersion, issues, preservedRaw: value,
  });
  if (!isRecord(value)) return fail([`${kind}: payload is not an object`]);
  const issues: string[] = [];
  let current: Record<string, unknown> = { ...value };

  // Core state may arrive wrapped in an envelope { version, state }.
  if (kind === "core" && isRecord(current.state) && typeof current.version === "number") {
    issues.push("core: unwrapped versioned envelope");
    current = { ...(current.state as Record<string, unknown>) };
  }

  const rawVersion = typeof current.version === "number" ? current.version : null;
  let version = rawVersion ?? 0;

  if (version > CURRENT_VERSION[kind]) {
    return fail([`${kind}: version ${version} is newer than supported ${CURRENT_VERSION[kind]}`], version);
  }

  // v0 -> v1 steps (pre-versioning payloads).
  if (version === 0) {
    if (kind === "profile") {
      // Early profiles could carry numeric fields as strings and no
      // freeOnly/depthPreference defaults.
      for (const key of ["weeklyHours", "timelineMonths"] as const) {
        if (typeof current[key] === "string") {
          const parsed = Number(current[key]);
          if (Number.isFinite(parsed)) current[key] = parsed;
        }
      }
      current.freeOnly ??= true;
      current.depthPreference ??= "core";
      current.learningStyle ??= "mixed";
      current.ratings ??= {};
      current.stack ??= [];
    }
    if (kind === "path") {
      current.messages ??= [];
      current.skipped ??= [];
      current.trimmed ??= [];
      current.completedSkillIds ??= [];
      current.completedProjectIds ??= [];
      current.fitsTimeline ??= true;
      current.requiredWeeklyHours ??= current.weeklyHours ?? 0;
    }
    if (kind === "core") {
      current.skillCompletions ??= {};
      current.projectCompletions ??= {};
      current.interviewPractice ??= {};
    }
    if (kind === "backup") {
      current.deletedNoteIds ??= [];
      current.deletedProjectIds ??= [];
      current.taskUpdatedAt ??= {};
    }
    current.version = 1;
    version = 1;
    issues.push(`${kind}: migrated v0 -> v1`);
  }

  return { ok: true, value: current, fromVersion: rawVersion, issues, preservedRaw: value };
};
