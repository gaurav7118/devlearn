import type { LearnerProfile } from "../types";
import type { GeneratedPath } from "./pathEngine";
import {
  parseGeneratedPath,
  parseInterviewPractice,
  parseLearnerProfile,
  parseProjectCompletions,
  parseSkillCompletions,
  type InterviewPractice,
  type ProjectCompletion,
  type ProjectCompletions,
  type SkillCompletion,
  type SkillCompletions,
} from "./learnerPathStorage";

export { isMissingTableError } from "./syncStatus";
import { isTimestamp, migratePayload } from "./payloadValidation";

/**
 * Phase 2c core sync: pure state, (de)serialisation and merge rules for
 * the learner's core roadmap state — profile, generated path, skill
 * completions, project completions and interview practice. Legacy
 * notes / knowledge base / review progress keeps syncing separately via
 * user_progress and is not part of this state.
 *
 * Merge rules (mergeCoreState) are deliberately loss-averse: progress
 * records union across devices so work done anywhere survives, while the
 * profile + path travel as a pair from whichever side changed most
 * recently (a path is only meaningful with the profile that made it).
 */

export type CoreState = {
  profile: LearnerProfile | null;
  path: GeneratedPath | null;
  skillCompletions: SkillCompletions;
  projectCompletions: ProjectCompletions;
  interviewPractice: InterviewPractice;
  /** ISO timestamp of the last local change; "" when never changed. */
  updatedAt: string;
};

/** Row shape of public.learner_core_state (see supabase/migrations). */
export type LearnerCoreStateRow = {
  user_id: string;
  profile: LearnerProfile | null;
  path: GeneratedPath | null;
  skill_completions: SkillCompletions;
  project_completions: ProjectCompletions;
  interview_practice: InterviewPractice;
  updated_at: string;
  version: number;
};

export const emptyCoreState = (): CoreState => ({
  profile: null,
  path: null,
  skillCompletions: {},
  projectCompletions: {},
  interviewPractice: {},
  updatedAt: "",
});

/** True when the state carries anything worth claiming / uploading. */
export const hasCoreData = (state: CoreState): boolean =>
  state.profile !== null ||
  state.path !== null ||
  Object.keys(state.skillCompletions).length > 0 ||
  Object.keys(state.projectCompletions).length > 0 ||
  Object.keys(state.interviewPractice).length > 0;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Validate an unknown camelCase core-state payload (backup file, cloud
 * row mapped to camelCase). Returns null only when the value itself is
 * not an object; individual malformed sub-fields are dropped to
 * null / {} via the existing storage parsers, so one bad field never
 * discards the rest of the learner's progress.
 */
export const parseCoreState = (value: unknown): CoreState | null => {
  if (!isRecord(value)) return null;
  const migrated = migratePayload("core", value);
  if (!migrated.ok || !migrated.value) return null;
  const record: Record<string, unknown> = migrated.value;
  return {
    profile:
      record.profile == null
        ? null
        : parseLearnerProfile(JSON.stringify(record.profile)),
    path:
      record.path == null ? null : parseGeneratedPath(JSON.stringify(record.path)),
    skillCompletions: parseSkillCompletions(
      JSON.stringify(record.skillCompletions ?? {}),
    ),
    projectCompletions: parseProjectCompletions(
      JSON.stringify(record.projectCompletions ?? {}),
    ),
    interviewPractice: parseInterviewPractice(
      JSON.stringify(record.interviewPractice ?? {}),
    ),
    updatedAt: isTimestamp(record.updatedAt) ? record.updatedAt : "",
  };
};

/** Serialise core state into a learner_core_state row for insert/update. */
export const coreStateToRow = (
  userId: string,
  state: CoreState,
  version: number,
): LearnerCoreStateRow => ({
  user_id: userId,
  profile: state.profile,
  path: state.path,
  skill_completions: state.skillCompletions,
  project_completions: state.projectCompletions,
  interview_practice: state.interviewPractice,
  updated_at: state.updatedAt || new Date().toISOString(),
  version,
});

/** Parse a learner_core_state row back into core state; null if malformed. */
export const rowToCoreState = (row: unknown): CoreState | null => {
  if (!isRecord(row)) return null;
  return parseCoreState({
    profile: row.profile ?? null,
    path: row.path ?? null,
    skillCompletions: row.skill_completions ?? {},
    projectCompletions: row.project_completions ?? {},
    interviewPractice: row.interview_practice ?? {},
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : "",
  });
};

// --- Merge rules -----------------------------------------------------------

const laterIso = (a: string, b: string): string => (a >= b ? a : b);

/**
 * Skill completions union across devices. Whole-skill "done"
 * (learned it) beats "known" (skipped it); known beats a part-wise
 * record (skipping the skill must not be undone by one ticked part
 * from another device); two part-wise records union their parts,
 * collapsing to whole done when every part is covered.
 */
const mergeSkillCompletion = (
  local: SkillCompletion,
  cloud: SkillCompletion,
): SkillCompletion => {
  const localKnown = local.state === "known";
  const cloudKnown = cloud.state === "known";
  const localPartial = !localKnown && Boolean(local.parts && Object.keys(local.parts).length);
  const cloudPartial = !cloudKnown && Boolean(cloud.parts && Object.keys(cloud.parts).length);
  if (localKnown !== cloudKnown) {
    const known = localKnown ? local : cloud;
    const otherPartial = localKnown ? cloudPartial : localPartial;
    return otherPartial ? known : localKnown ? cloud : local;
  }
  if (localKnown) return local.completedAt >= cloud.completedAt ? local : cloud;
  if (!localPartial && !cloudPartial) {
    return local.completedAt >= cloud.completedAt ? local : cloud;
  }
  if (localPartial !== cloudPartial) {
    // Whole done covers every part; it wins over a partial record.
    return localPartial ? cloud : local;
  }
  const parts: Record<string, string> = { ...(cloud.parts ?? {}) };
  for (const [part, at] of Object.entries(local.parts ?? {})) {
    parts[part] = parts[part] && parts[part] >= at ? parts[part] : at;
  }
  const partCount = Math.max(local.partCount ?? 0, cloud.partCount ?? 0) || undefined;
  const completedAt = laterIso(local.completedAt, cloud.completedAt);
  if (partCount && Object.keys(parts).length >= partCount) {
    return { skillId: local.skillId, completedAt, state: "done" };
  }
  return {
    skillId: local.skillId,
    completedAt,
    state: "done",
    parts,
    ...(partCount ? { partCount } : {}),
  };
};

const mergeSkillCompletions = (
  local: SkillCompletions,
  cloud: SkillCompletions,
): SkillCompletions => {
  const merged: SkillCompletions = { ...cloud };
  for (const [skillId, localRecord] of Object.entries(local)) {
    const cloudRecord = merged[skillId];
    merged[skillId] = cloudRecord
      ? mergeSkillCompletion(localRecord, cloudRecord)
      : localRecord;
  }
  return merged;
};

const mergeProjectCompletion = (
  local: ProjectCompletion,
  cloud: ProjectCompletion,
): ProjectCompletion => {
  // Evidence/notes come from the side that completed later; when that
  // side left a field empty, fall back to the other side's value so a
  // link typed on one device is never lost. Ties prefer local.
  const later = local.completedAt >= cloud.completedAt ? local : cloud;
  const earlier = later === local ? cloud : local;
  return {
    projectId: local.projectId,
    checkedItems: [...new Set([...local.checkedItems, ...cloud.checkedItems])],
    evidenceUrl: later.evidenceUrl.trim() !== "" ? later.evidenceUrl : earlier.evidenceUrl,
    notes: later.notes.trim() !== "" ? later.notes : earlier.notes,
    selfValidated: local.selfValidated || cloud.selfValidated,
    completedAt: laterIso(local.completedAt, cloud.completedAt),
  };
};

/** Project completions union; per project see mergeProjectCompletion. */
const mergeProjectCompletions = (
  local: ProjectCompletions,
  cloud: ProjectCompletions,
): ProjectCompletions => {
  const merged: ProjectCompletions = { ...cloud };
  for (const [projectId, localRecord] of Object.entries(local)) {
    const cloudRecord = merged[projectId];
    merged[projectId] = cloudRecord
      ? mergeProjectCompletion(localRecord, cloudRecord)
      : localRecord;
  }
  return merged;
};

/** Interview practice union: ticked items from both devices survive. */
const mergeInterviewPractice = (
  local: InterviewPractice,
  cloud: InterviewPractice,
): InterviewPractice => {
  const merged: InterviewPractice = {};
  for (const skillId of new Set([
    ...Object.keys(local),
    ...Object.keys(cloud),
  ])) {
    const items = [
      ...new Set([...(local[skillId] ?? []), ...(cloud[skillId] ?? [])]),
    ];
    if (items.length > 0) merged[skillId] = items;
  }
  return merged;
};

export type CoreStateMerge = {
  state: CoreState;
  /** Which side supplied the profile + path pair. */
  profileSource: "local" | "cloud" | "none";
  /** True when the cloud profile/path replaced a different local pair. */
  cloudReplacedLocal: boolean;
};

/**
 * Merge local and cloud core state. Progress records union (above);
 * profile + path are taken as a pair from the side with the later
 * timestamp (profile.updatedAt, falling back to the state's updatedAt),
 * or from the only side that has one. Ties keep local, so an unchanged
 * device never has its roadmap swapped under it. Merged updatedAt is
 * the latest timestamp involved.
 */
export const mergeCoreState = (
  local: CoreState,
  cloud: CoreState,
): CoreStateMerge => {
  const localHasPair = local.profile !== null || local.path !== null;
  const cloudHasPair = cloud.profile !== null || cloud.path !== null;
  const localPairAt = local.profile?.updatedAt || local.updatedAt;
  const cloudPairAt = cloud.profile?.updatedAt || cloud.updatedAt;

  let profileSource: CoreStateMerge["profileSource"] = "none";
  if (localHasPair && cloudHasPair) {
    profileSource = cloudPairAt > localPairAt ? "cloud" : "local";
  } else if (localHasPair) {
    profileSource = "local";
  } else if (cloudHasPair) {
    profileSource = "cloud";
  }

  const pair = profileSource === "cloud" ? cloud : local;
  const cloudReplacedLocal =
    profileSource === "cloud" &&
    localHasPair &&
    (JSON.stringify(local.profile) !== JSON.stringify(cloud.profile) ||
      JSON.stringify(local.path) !== JSON.stringify(cloud.path));

  return {
    state: {
      profile: profileSource === "none" ? null : pair.profile,
      path: profileSource === "none" ? null : pair.path,
      skillCompletions: mergeSkillCompletions(
        local.skillCompletions,
        cloud.skillCompletions,
      ),
      projectCompletions: mergeProjectCompletions(
        local.projectCompletions,
        cloud.projectCompletions,
      ),
      interviewPractice: mergeInterviewPractice(
        local.interviewPractice,
        cloud.interviewPractice,
      ),
      updatedAt: laterIso(
        laterIso(local.updatedAt, cloud.updatedAt),
        pair.profile?.updatedAt ?? "",
      ),
    },
    profileSource,
    cloudReplacedLocal,
  };
};
