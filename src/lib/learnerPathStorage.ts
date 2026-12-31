import type {
  CurrentRole,
  DepthPreference,
  ExperienceBand,
  InterviewCompanyType,
  InterviewProfile,
  InterviewRound,
  InterviewTargetRole,
  LearnerProfile,
  LearningStyle,
  SkillRating,
} from "../types";
import type { GeneratedPath } from "./pathEngine";
import type { CoreState } from "./coreStateSync";
import { withWeeklyHours } from "./weeklyTarget";
import {
  boundedStringArray,
  isBoundedString,
  isFiniteInRange,
  isTimestamp,
  migratePayload,
  validateGeneratedPath,
} from "./payloadValidation";

/**
 * Local-first storage for custom paths (Phase 2a).
 * Plan before sign-in, full local use: onboarding answers autosave so a
 * refresh resumes where the learner left off; the finished profile + path
 * live under their own namespaced keys and never touch legacy progress keys.
 * Phase 2c syncs these payloads to Supabase (learner_core_state) when
 * signed in; local storage stays the source the UI reads.
 */

export const ONBOARDING_KEY = "devlearn.onboarding.v1";
export const PROFILE_KEY = "devlearn.profile.v1";
export const PATH_KEY = "devlearn.path.v1";
export const PROJECT_COMPLETIONS_KEY = "devlearn.projectCompletions.v1";
export const SKILL_COMPLETIONS_KEY = "devlearn.skillCompletions.v1";
export const OPENED_RESOURCES_KEY = "devlearn.openedResources.v1";

export const RATING_KEYS = ["python", "apis", "databases", "cloud", "ml-basics"] as const;
export type RatingKey = (typeof RATING_KEYS)[number];

export type OnboardingAnswers = {
  step: number;
  goal: string;
  experienceBand: ExperienceBand | "";
  currentRole: CurrentRole | "";
  stack: string[];
  ratings: Partial<Record<RatingKey, SkillRating>>;
  timelineMonths: number;
  weeklyHours: number;
  studyDays: number[];
  depthPreference: DepthPreference | "";
  learningStyle: LearningStyle;
  // Interview-prep answers (only asked when goal is ai-interview-prep).
  interviewTargetRole: InterviewTargetRole | "";
  interviewCompanyType: InterviewCompanyType | "";
  interviewWeeks: number;
  interviewRounds: InterviewRound[];
  interviewWeakestRounds: InterviewRound[];
};

export const emptyAnswers = (): OnboardingAnswers => ({
  step: 0,
  goal: "",
  experienceBand: "",
  currentRole: "",
  stack: [],
  ratings: {},
  timelineMonths: 0,
  weeklyHours: 0,
  studyDays: [],
  depthPreference: "",
  learningStyle: "mixed",
  interviewTargetRole: "",
  interviewCompanyType: "",
  interviewWeeks: 0,
  interviewRounds: [],
  interviewWeakestRounds: [],
});

export const INTERVIEW_GOAL_ID = "ai-interview-prep";
export const isInterviewAnswers = (answers: OnboardingAnswers): boolean =>
  answers.goal === INTERVIEW_GOAL_ID;

/** True when onboarding should use student framing (no "your stack today"). */
export const isStudentAnswers = (answers: OnboardingAnswers): boolean =>
  answers.experienceBand === "student" || answers.currentRole === "student";

/**
 * Keep experience band and role consistent: a student cannot also be
 * "5+ years", and an experienced engineer cannot pick the Student role.
 * The most recent change wins (the changed field is passed in the patch).
 */
export const reconcileAnswers = (
  answers: OnboardingAnswers,
  patch: Partial<OnboardingAnswers>,
): OnboardingAnswers => {
  const next = { ...answers, ...patch };
  if (patch.experienceBand === "student") next.currentRole = "student";
  else if (patch.experienceBand && next.currentRole === "student") next.currentRole = "";
  if (patch.currentRole === "student") next.experienceBand = "student";
  else if (patch.currentRole && next.experienceBand === "student") next.experienceBand = "";
  return next;
};

/**
 * Rating keys worth asking about, given role/stack/experience.
 * Ratings exist to skip known skills, so areas outside the learner's world
 * are assumed "none" instead of being presented as expected knowledge
 * (a React-only learner is not asked to rate Python/APIs/databases/cloud).
 * Keys the learner already rated above "none" stay visible so nothing is hidden.
 */
export const relevantRatingKeys = (answers: OnboardingAnswers): RatingKey[] => {
  const stack = new Set(answers.stack.map((item) => item.toLowerCase()));
  const role = answers.currentRole;
  const relevant = new Set<RatingKey>();
  if (stack.has("python") || role === "data") relevant.add("python");
  if (
    role === "backend" || role === "fullstack" || role === "data" ||
    stack.has("node") || stack.has("spring") || stack.has("java") || stack.has("go") ||
    stack.has("csharp") || stack.has("dotnet") || stack.has("php") || stack.has("rust")
  ) {
    relevant.add("apis");
    relevant.add("databases");
  }
  if (stack.has("sql") || stack.has("postgres")) relevant.add("databases");
  if (
    role === "devops" || stack.has("aws") || stack.has("docker") || stack.has("kubernetes") ||
    ((answers.experienceBand === "2-5" || answers.experienceBand === "5+") &&
      (role === "backend" || role === "fullstack"))
  ) {
    relevant.add("cloud");
  }
  // ML basics is the most relevant area for an AI route — never hide
  // it behind "tap to change" (audit finding).
  relevant.add("ml-basics");
  for (const key of RATING_KEYS) {
    const rating = answers.ratings[key];
    if (rating && rating !== "none") relevant.add(key);
  }
  return RATING_KEYS.filter((key) => relevant.has(key));
};

/** Rating keys assumed "none" (shown collapsed, expandable in the UI). */
export const assumedRatingKeys = (answers: OnboardingAnswers): RatingKey[] => {
  const relevant = new Set(relevantRatingKeys(answers));
  return RATING_KEYS.filter((key) => !relevant.has(key));
};

/** Complete ratings record for the engine: unasked areas are "none". */
export const completeRatings = (
  answers: OnboardingAnswers,
): Record<RatingKey, SkillRating> => {
  const ratings = {} as Record<RatingKey, SkillRating>;
  for (const key of RATING_KEYS) ratings[key] = answers.ratings[key] ?? "none";
  return ratings;
};

const EXPERIENCE_BANDS = new Set(["student", "0-2", "2-5", "5+"]);
const ROLES = new Set(["backend", "frontend", "fullstack", "data", "devops", "student", "other"]);
const RATINGS = new Set(["none", "basic", "comfortable", "strong"]);
const STYLES = new Set(["projects", "videos", "docs", "mixed"]);
const INTERVIEW_TARGET_ROLES = new Set(["ai-engineer", "genai", "ml-engineer", "ai-backend"]);
const INTERVIEW_COMPANY_TYPES = new Set(["product-startup", "big-tech", "service", "ai-startup"]);
const INTERVIEW_ROUNDS = new Set(["dsa", "ml-llm-theory", "system-design", "project-deep-dive", "behavioural"]);
export const INTERVIEW_WEEK_OPTIONS = [2, 4, 6, 8] as const;

const asRoundArray = (value: unknown): InterviewRound[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is InterviewRound => typeof item === "string" && INTERVIEW_ROUNDS.has(item)))]
    : [];

/** Validate an interview profile payload; null when absent/malformed. */
export const parseInterviewProfile = (value: unknown): InterviewProfile | null => {
  if (!isRecord(value)) return null;
  if (typeof value.targetRole !== "string" || !INTERVIEW_TARGET_ROLES.has(value.targetRole)) return null;
  if (typeof value.companyType !== "string" || !INTERVIEW_COMPANY_TYPES.has(value.companyType)) return null;
  const weeks = typeof value.weeksUntilInterview === "number" ? value.weeksUntilInterview : 0;
  if (!INTERVIEW_WEEK_OPTIONS.includes(weeks as (typeof INTERVIEW_WEEK_OPTIONS)[number])) return null;
  const rounds = asRoundArray(value.rounds);
  if (rounds.length === 0) return null;
  return {
    targetRole: value.targetRole as InterviewTargetRole,
    companyType: value.companyType as InterviewCompanyType,
    weeksUntilInterview: weeks,
    rounds,
    weakestRounds: asRoundArray(value.weakestRounds).filter((round) => rounds.includes(round)),
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

const asDayArray = (value: unknown): number[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))]
    : [];

/** Parse + validate autosaved onboarding answers. Returns null on anything malformed. */
export const parseOnboardingAnswers = (raw: string | null): OnboardingAnswers | null => {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const ratings: Partial<Record<RatingKey, SkillRating>> = {};
  if (isRecord(data.ratings)) {
    for (const key of RATING_KEYS) {
      const value = data.ratings[key];
      if (typeof value === "string" && RATINGS.has(value)) ratings[key] = value as SkillRating;
    }
  }
  const timeline = typeof data.timelineMonths === "number" ? data.timelineMonths : 0;
  const hours = typeof data.weeklyHours === "number" ? data.weeklyHours : 0;
  return {
    step: Number.isInteger(data.step) ? Math.min(6, Math.max(0, data.step as number)) : 0,
    goal: typeof data.goal === "string" ? data.goal : "",
    experienceBand:
      typeof data.experienceBand === "string" && EXPERIENCE_BANDS.has(data.experienceBand)
        ? (data.experienceBand as ExperienceBand)
        : "",
    currentRole:
      typeof data.currentRole === "string" && ROLES.has(data.currentRole)
        ? (data.currentRole as CurrentRole)
        : "",
    stack: asStringArray(data.stack).slice(0, 32),
    ratings,
    timelineMonths: [1, 2, 3, 6, 9, 12].includes(timeline) ? timeline : 0,
    weeklyHours: hours >= 1 && hours <= 20 ? Math.round(hours) : 0,
    studyDays: asDayArray(data.studyDays),
    depthPreference:
      data.depthPreference === "core" || data.depthPreference === "depth"
        ? data.depthPreference
        : "",
    learningStyle:
      typeof data.learningStyle === "string" && STYLES.has(data.learningStyle)
        ? (data.learningStyle as LearningStyle)
        : "mixed",
    interviewTargetRole:
      typeof data.interviewTargetRole === "string" && INTERVIEW_TARGET_ROLES.has(data.interviewTargetRole)
        ? (data.interviewTargetRole as InterviewTargetRole)
        : "",
    interviewCompanyType:
      typeof data.interviewCompanyType === "string" && INTERVIEW_COMPANY_TYPES.has(data.interviewCompanyType)
        ? (data.interviewCompanyType as InterviewCompanyType)
        : "",
    interviewWeeks: INTERVIEW_WEEK_OPTIONS.includes(data.interviewWeeks as never)
      ? (data.interviewWeeks as number)
      : 0,
    interviewRounds: asRoundArray(data.interviewRounds),
    interviewWeakestRounds: asRoundArray(data.interviewWeakestRounds),
  };
};

/** A step is complete when its required answers are present. Step 6 = reveal. */
export const isStepComplete = (answers: OnboardingAnswers, step: number): boolean => {
  switch (step) {
    case 0:
      return answers.goal !== "";
    case 1:
      return answers.experienceBand !== "" && answers.currentRole !== "";
    case 2:
      // Interview prep swaps stack for target role + company type.
      return isInterviewAnswers(answers)
        ? answers.interviewTargetRole !== "" && answers.interviewCompanyType !== ""
        : true; // stack is multi-select; empty is a valid answer
    case 3:
      if (isInterviewAnswers(answers)) return answers.interviewRounds.length > 0;
      // Only relevant areas need an explicit rating; the rest are assumed
      // "none" (see relevantRatingKeys). No relevant keys = complete.
      return relevantRatingKeys(answers).every((key) => answers.ratings[key] !== undefined);
    case 4:
      return isInterviewAnswers(answers)
        ? answers.interviewWeeks > 0 && answers.weeklyHours > 0
        : answers.timelineMonths > 0 && answers.weeklyHours > 0;
    case 5:
      return answers.depthPreference !== "";
    default:
      return true;
  }
};

/**
 * Why Continue is disabled, in plain words — silent disabled buttons
 * were an audit finding. Empty string when the step is complete.
 */
export const stepMissingHint = (answers: OnboardingAnswers, step: number): string => {
  if (isStepComplete(answers, step)) return "";
  switch (step) {
    case 0:
      return "Choose one goal to continue.";
    case 1:
      if (!answers.experienceBand && !answers.currentRole)
        return "Pick your experience and your current role — both answers shape your route.";
      return answers.experienceBand
        ? "Pick your current role to continue."
        : "Pick your experience to continue.";
    case 2:
      return "Pick a target role and company type — interview rounds differ by both.";
    case 3:
      if (isInterviewAnswers(answers)) return "Pick at least one round you expect.";
      return "Rate each area shown — honest ratings let us skip what you know.";
    case 4:
      if (answers.weeklyHours <= 0)
        return "Set your weekly hours (1–20) — your whole timeline is built around them.";
      return isInterviewAnswers(answers)
        ? "Pick when your interviews are."
        : "Pick a timeline — we'll show honestly whether it fits.";
    case 5:
      return "Choose how deep you want to go.";
    default:
      return "";
  }
};

export const isOnboardingComplete = (answers: OnboardingAnswers): boolean =>
  [0, 1, 2, 3, 4, 5].every((step) => isStepComplete(answers, step));

/** Build the engine profile from completed answers. Throws if incomplete. */
export const buildProfile = (answers: OnboardingAnswers, now: string): LearnerProfile => {
  if (!isOnboardingComplete(answers)) {
    throw new Error("Onboarding answers are incomplete.");
  }
  return {
    version: 1,
    experienceBand: answers.experienceBand as ExperienceBand,
    currentRole: answers.currentRole as CurrentRole,
    stack: [...answers.stack],
    ratings: completeRatings(answers),
    goal: answers.goal,
    timelineMonths: isInterviewAnswers(answers)
      ? Math.round((answers.interviewWeeks / 4.33) * 100) / 100
      : answers.timelineMonths,
    weeklyHours: answers.weeklyHours,
    ...(answers.studyDays.length ? { studyDays: [...answers.studyDays].sort() } : {}),
    learningStyle: answers.learningStyle,
    freeOnly: true,
    depthPreference: answers.depthPreference as DepthPreference,
    ...(isInterviewAnswers(answers)
      ? {
          interview: {
            targetRole: answers.interviewTargetRole as InterviewTargetRole,
            companyType: answers.interviewCompanyType as InterviewCompanyType,
            weeksUntilInterview: answers.interviewWeeks,
            rounds: [...answers.interviewRounds],
            weakestRounds: answers.interviewWeakestRounds.filter((round) =>
              answers.interviewRounds.includes(round),
            ),
          },
        }
      : {}),
    createdAt: now,
    updatedAt: now,
  };
};

/** Prefill onboarding answers from a saved profile (Adjust answers flow). */
export const answersFromProfile = (profile: LearnerProfile): OnboardingAnswers => {
  const ratings: Partial<Record<RatingKey, SkillRating>> = {};
  for (const key of RATING_KEYS) {
    const value = profile.ratings[key];
    if (value) ratings[key] = value;
  }
  return {
    step: 0,
    goal: profile.goal,
    experienceBand: profile.experienceBand,
    currentRole: profile.currentRole,
    stack: [...profile.stack],
    ratings,
    timelineMonths: profile.timelineMonths,
    weeklyHours: profile.weeklyHours,
    studyDays: profile.studyDays ? [...profile.studyDays] : [],
    depthPreference: profile.depthPreference,
    learningStyle: profile.learningStyle,
    interviewTargetRole: profile.interview?.targetRole ?? "",
    interviewCompanyType: profile.interview?.companyType ?? "",
    interviewWeeks: profile.interview?.weeksUntilInterview ?? 4,
    interviewRounds: profile.interview ? [...profile.interview.rounds] : [],
    interviewWeakestRounds: profile.interview ? [...profile.interview.weakestRounds] : [],
  };
};

/** Parse + validate a saved learner profile. Returns null on anything malformed. */
export const parseLearnerProfile = (raw: string | null): LearnerProfile | null => {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const migrated = migratePayload("profile", data);
  if (!migrated.ok || !migrated.value) return null;
  const record: Record<string, unknown> = migrated.value;
  data = record;
  if (!isBoundedString(record.goal, 128) || record.goal === "") return null;
  if (typeof record.experienceBand !== "string" || !EXPERIENCE_BANDS.has(record.experienceBand)) return null;
  if (typeof record.currentRole !== "string" || !ROLES.has(record.currentRole)) return null;
  if (!isFiniteInRange(record.timelineMonths, 0.1, 36)) return null;
  if (!isFiniteInRange(record.weeklyHours, 1, 20)) return null;
  const stack = boundedStringArray(record.stack ?? [], 32, 64);
  if (!stack) return null;
  if (record.depthPreference !== "core" && record.depthPreference !== "depth") return null;
  const ratings: Record<string, SkillRating> = {};
  if (isRecord(record.ratings)) {
    for (const [key, value] of Object.entries(record.ratings).slice(0, 64)) {
      if (key.length <= 64 && typeof value === "string" && RATINGS.has(value)) ratings[key] = value as SkillRating;
    }
  }
  return {
    version: 1,
    experienceBand: record.experienceBand as ExperienceBand,
    currentRole: record.currentRole as CurrentRole,
    stack,
    ratings,
    goal: record.goal,
    timelineMonths: record.timelineMonths,
    weeklyHours: record.weeklyHours,
    ...(asDayArray(record.studyDays).length ? { studyDays: asDayArray(record.studyDays) } : {}),
    learningStyle:
      typeof record.learningStyle === "string" && STYLES.has(record.learningStyle)
        ? (record.learningStyle as LearningStyle)
        : "mixed",
    freeOnly: true,
    depthPreference: record.depthPreference,
    ...(typeof record.templateId === "string" ? { templateId: record.templateId } : {}),
    ...(parseInterviewProfile(record.interview)
      ? { interview: parseInterviewProfile(record.interview) as InterviewProfile }
      : {}),
    createdAt: isTimestamp(record.createdAt) ? record.createdAt : "",
    updatedAt: isTimestamp(record.updatedAt) ? record.updatedAt : "",
  };
};

/**
 * Deep validation of a saved generated path (Batch 4b): every week,
 * item, id list, date and total is checked, and the embedded profile
 * snapshot must itself parse. Corrupt paths return null so the UI
 * replans from the saved profile instead of crashing on bad data.
 */
export const parseGeneratedPath = (raw: string | null): GeneratedPath | null => {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const migrated = migratePayload("path", data);
  if (!migrated.ok || !migrated.value) return null;
  const path = validateGeneratedPath(migrated.value);
  if (!path) return null;
  const snapshot = parseLearnerProfile(JSON.stringify(path.profileSnapshot));
  if (!snapshot) return null;
  return { ...path, profileSnapshot: snapshot };
};

// --- Project completion + validation (local-first; Phase 2c core sync) ---

export type ProjectCompletion = {
  projectId: string;
  /** Must-have checklist items the learner ticked (brief must-have texts). */
  checkedItems: string[];
  /** Evidence: GitHub repo or demo link. */
  evidenceUrl: string;
  notes: string;
  /** Learner confirmed the self-validation statements. */
  selfValidated: boolean;
  /** ISO timestamp when marked complete; "" while in progress. */
  completedAt: string;
};

export type ProjectCompletions = Record<string, ProjectCompletion>;

export const emptyProjectCompletion = (projectId: string): ProjectCompletion => ({
  projectId,
  checkedItems: [],
  evidenceUrl: "",
  notes: "",
  selfValidated: false,
  completedAt: "",
});

/** Ready to mark complete: every must-have ticked, evidence present, self-validated. */
export const isProjectReadyToComplete = (
  mustHaves: string[],
  completion: ProjectCompletion,
): boolean =>
  mustHaves.every((item) => completion.checkedItems.includes(item)) &&
  completion.evidenceUrl.trim() !== "" &&
  completion.selfValidated;

/**
 * Button label that doubles as the remaining-requirement hint, so the
 * disabled state explains itself instead of needing helper text below.
 */
export const projectCompletionButtonLabel = (
  mustHaves: string[],
  completion: ProjectCompletion,
): string => {
  const checked = mustHaves.filter((item) => completion.checkedItems.includes(item)).length;
  if (checked < mustHaves.length) {
    return `Mark complete · ${checked} of ${mustHaves.length} must-haves`;
  }
  if (completion.evidenceUrl.trim() === "") return "Add evidence to complete";
  if (!completion.selfValidated) return "Self-validate to complete";
  return "Mark complete";
};

export const parseProjectCompletions = (raw: string | null): ProjectCompletions => {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isRecord(data)) return {};
  const completions: ProjectCompletions = {};
  for (const [projectId, value] of Object.entries(data).slice(0, 1000)) {
    if (!isRecord(value) || projectId.length > 128) continue;
    completions[projectId] = {
      projectId,
      checkedItems: (boundedStringArray(value.checkedItems ?? [], 100, 500) ?? []),
      evidenceUrl: isBoundedString(value.evidenceUrl, 2048) ? value.evidenceUrl : "",
      notes: isBoundedString(value.notes, 10000) ? value.notes : "",
      selfValidated: value.selfValidated === true,
      completedAt: typeof value.completedAt === "string" ? value.completedAt : "",
    };
  }
  return completions;
};

// --- Skill completion (local-first; Phase 2c core sync) ---

export type SkillState = "todo" | "done" | "known";

export type SkillCompletion = {
  skillId: string;
  /** ISO timestamp of the latest done/known action. */
  completedAt: string;
  /**
   * "done" = completed through learning; "known" = skipped because the
   * learner already knows it. Absent in records written before this
   * field existed — those are "done" (backward compatible).
   */
  state?: "done" | "known";
  /**
   * Part-wise completion for a skill split across weeks: part index
   * (1-based, as a string key) -> ISO timestamp that part was ticked.
   * Present only while SOME but not all parts are done. A "done"
   * record WITHOUT parts is a whole-skill completion — every legacy
   * record, Home ticks and the final part tick all mean all parts
   * done, so old saved data needs no migration and loses nothing.
   * "known" is always whole-skill and never carries parts.
   */
  parts?: Record<string, string>;
  /** How many parts the skill had when parts were recorded. */
  partCount?: number;
};

export type SkillCompletions = Record<string, SkillCompletion>;

export const parseSkillCompletions = (raw: string | null): SkillCompletions => {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isRecord(data)) return {};
  const completions: SkillCompletions = {};
  for (const [skillId, value] of Object.entries(data).slice(0, 1000)) {
    if (!isRecord(value) || skillId.length > 128) continue;
    if (!isTimestamp(value.completedAt)) continue;
    if (value.state !== undefined && value.state !== "done" && value.state !== "known") continue;
    const state = value.state === "known" ? "known" : "done";
    // Part-wise ticks: bounded part indexes with real timestamps.
    // Junk entries are dropped, never guessed; an empty/absent map
    // keeps the legacy whole-skill meaning. Known ignores parts.
    let parts: Record<string, string> | undefined;
    if (state === "done" && isRecord(value.parts)) {
      const entries = Object.entries(value.parts)
        .filter(([key, at]) => /^[1-9]\d{0,1}$/.test(key) && Number(key) <= 20 && isTimestamp(at))
        .slice(0, 20);
      if (entries.length > 0) parts = Object.fromEntries(entries) as Record<string, string>;
    }
    const partCount =
      parts && Number.isInteger(value.partCount) && (value.partCount as number) >= 1 && (value.partCount as number) <= 20
        ? (value.partCount as number)
        : undefined;
    completions[skillId] = {
      skillId,
      completedAt: value.completedAt,
      state,
      ...(parts ? { parts } : {}),
      ...(partCount ? { partCount } : {}),
    };
  }
  return completions;
};

/**
 * Whole-skill state from its record alone. A part-wise record (some
 * parts ticked, not all) is NOT done at skill level, so it reads
 * "todo" here — path-aware callers use occurrence helpers below to
 * see which parts are ticked. No record = still to do.
 */
export const skillStateOf = (
  completions: SkillCompletions,
  skillId: string,
): SkillState => {
  const record = completions[skillId];
  if (!record) return "todo";
  if (record.state === "known") return "known";
  return record.parts && Object.keys(record.parts).length > 0 ? "todo" : "done";
};

/** True when some but not all parts of a split skill are ticked. */
export const isPartialSkillCompletion = (
  completions: SkillCompletions,
  skillId: string,
): boolean => {
  const record = completions[skillId];
  return Boolean(
    record && record.state !== "known" && record.parts && Object.keys(record.parts).length > 0,
  );
};

/** Sorted 1-based part indexes ticked done (empty unless partial). */
export const completedSkillParts = (
  completions: SkillCompletions,
  skillId: string,
): number[] =>
  Object.keys(completions[skillId]?.parts ?? {})
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 1)
    .sort((a, b) => a - b);

/**
 * State of ONE weekly occurrence (Part n of a split skill, or the
 * only occurrence of an unsplit skill). Known and legacy/whole done
 * resolve every occurrence; a part-wise record resolves only its
 * ticked parts.
 */
export const skillPartStateOf = (
  completions: SkillCompletions,
  skillId: string,
  partIndex: number,
): SkillState => {
  const record = completions[skillId];
  if (!record) return "todo";
  if (record.state === "known") return "known";
  if (!record.parts || Object.keys(record.parts).length === 0) return "done";
  return record.parts[String(partIndex)] ? "done" : "todo";
};

/**
 * Move one skill between todo / done / known. Pure: returns a new
 * record. "todo" removes the record (undo / learn it anyway), so a
 * known skill can always come back onto the path.
 */
export const setSkillState = (
  completions: SkillCompletions,
  skillId: string,
  state: SkillState,
  now: string,
): SkillCompletions => {
  const next = { ...completions };
  if (state === "todo") delete next[skillId];
  else next[skillId] = { skillId, completedAt: now, state };
  return next;
};

/** Toggle one skill's completion. Pure: returns a new record. */
export const toggleSkillCompletion = (
  completions: SkillCompletions,
  skillId: string,
  now: string,
): SkillCompletions =>
  setSkillState(
    completions,
    skillId,
    skillStateOf(completions, skillId) === "todo" && !isPartialSkillCompletion(completions, skillId)
      ? "done"
      : "todo",
    now,
  );

/**
 * Tick/untick ONE part of a split skill. Pure.
 * - Ticking the last open part collapses to a whole-skill done
 *   record (no parts), the same shape legacy data already has.
 * - Unticking one part of a whole/legacy done expands it to the
 *   remaining parts with the original timestamp, so no other part
 *   loses its tick.
 * - Unticking the only ticked part removes the record.
 * Known is whole-skill: part ticks never apply to it (callers move
 * known -> todo/done at skill level instead).
 */
export const setSkillPartDone = (
  completions: SkillCompletions,
  skillId: string,
  partIndex: number,
  partCount: number,
  done: boolean,
  now: string,
): SkillCompletions => {
  const record = completions[skillId];
  if (record?.state === "known") return completions;
  const count = Math.max(1, Math.min(20, Math.floor(partCount) || 1));
  const index = Math.max(1, Math.min(count, Math.floor(partIndex) || 1));
  const next = { ...completions };
  if (done) {
    if (record && !record.parts) return completions; // already whole done
    const parts = { ...(record?.parts ?? {}), [String(index)]: now };
    if (Object.keys(parts).length >= count) {
      next[skillId] = { skillId, completedAt: now, state: "done" };
    } else {
      next[skillId] = { skillId, completedAt: now, state: "done", parts, partCount: count };
    }
    return next;
  }
  if (!record) return completions;
  if (!record.parts) {
    // Whole/legacy done: keep every other part ticked.
    if (count <= 1) {
      delete next[skillId];
      return next;
    }
    const parts: Record<string, string> = {};
    for (let part = 1; part <= count; part += 1) {
      if (part !== index) parts[String(part)] = record.completedAt;
    }
    next[skillId] = { ...record, state: "done", parts, partCount: count };
    return next;
  }
  const parts = { ...record.parts };
  delete parts[String(index)];
  if (Object.keys(parts).length === 0) {
    delete next[skillId];
  } else {
    next[skillId] = {
      ...record,
      completedAt: Object.values(parts).sort()[Object.keys(parts).length - 1] ?? record.completedAt,
      parts,
      partCount: count,
    };
  }
  return next;
};

// --- localStorage wrappers (guarded; storage may be unavailable) ---

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): boolean => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

const remove = (key: string): boolean => {
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
};

// --- Phase 2c core sync: local meta + change events ---

/** Sync bookkeeping for core state: last local change / last cloud sync. */
export const CORE_SYNC_META_KEY = "devlearn.coreSync.v1";
/** Fired after a local core-state save; the sync hook uploads (debounced). */
export const CORE_STATE_CHANGED_EVENT = "devlearn:core-state-changed";
/** Fired after merged/cloud core state is persisted; UI reloads local state. */
export const CORE_STATE_APPLIED_EVENT = "devlearn:core-state-applied";

export type CoreSyncMeta = {
  /** ISO timestamp of the last local core-state change; "" if none. */
  updatedAt: string;
  /** ISO timestamp of the last successful cloud sync; "" if never. */
  lastSyncedAt: string;
};

export const loadCoreSyncMeta = (): CoreSyncMeta => {
  const raw = read(CORE_SYNC_META_KEY);
  if (!raw) return { updatedAt: "", lastSyncedAt: "" };
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return { updatedAt: "", lastSyncedAt: "" };
    return {
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
      lastSyncedAt: typeof data.lastSyncedAt === "string" ? data.lastSyncedAt : "",
    };
  } catch {
    return { updatedAt: "", lastSyncedAt: "" };
  }
};

const saveCoreSyncMeta = (meta: CoreSyncMeta): boolean =>
  write(CORE_SYNC_META_KEY, JSON.stringify(meta));

/** Record a successful cloud sync (keeps the local-change timestamp). */
export const recordCoreSyncSuccess = (at: string): void => {
  saveCoreSyncMeta({ ...loadCoreSyncMeta(), lastSyncedAt: at });
};

const dispatchCoreEvent = (name: string): void => {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent(name));
  }
};

/**
 * Mark core state as locally changed: bump the meta timestamp and notify
 * listeners (the sync hook debounces an upload when signed in). Called by
 * every core save function below; also used after a backup import merge.
 */
export const dispatchCoreStateChanged = (): void => {
  saveCoreSyncMeta({ ...loadCoreSyncMeta(), updatedAt: new Date().toISOString() });
  dispatchCoreEvent(CORE_STATE_CHANGED_EVENT);
};

/** Notify the UI that merged/cloud core state was persisted locally. */
export const dispatchCoreStateApplied = (): void => {
  dispatchCoreEvent(CORE_STATE_APPLIED_EVENT);
};

/** Snapshot of all core state currently stored on this device. */
export const readCoreStateLocal = (): CoreState => {
  const profile = loadSavedProfile();
  return {
    profile,
    path: loadSavedPath(),
    skillCompletions: loadSkillCompletions(),
    projectCompletions: loadProjectCompletions(),
    interviewPractice: loadInterviewPractice(),
    // Devices that saved a profile before core sync existed have no meta;
    // the profile's own timestamp is the best "last changed" signal.
    updatedAt: loadCoreSyncMeta().updatedAt || profile?.updatedAt || "",
  };
};

/**
 * Persist a merged/cloud core state over the local keys WITHOUT firing
 * the changed event (applying remote state must not trigger an upload
 * loop). Null profile/path remove their keys. The meta updatedAt follows
 * the applied state; lastSyncedAt is preserved.
 */
export const persistCoreStateLocal = (state: CoreState): boolean => {
  const results = [
    state.profile
      ? write(PROFILE_KEY, JSON.stringify(state.profile))
      : remove(PROFILE_KEY),
    state.path ? write(PATH_KEY, JSON.stringify(state.path)) : remove(PATH_KEY),
    write(SKILL_COMPLETIONS_KEY, JSON.stringify(state.skillCompletions)),
    write(PROJECT_COMPLETIONS_KEY, JSON.stringify(state.projectCompletions)),
    write(INTERVIEW_PRACTICE_KEY, JSON.stringify(state.interviewPractice)),
    saveCoreSyncMeta({
      updatedAt: state.updatedAt || loadCoreSyncMeta().updatedAt,
      lastSyncedAt: loadCoreSyncMeta().lastSyncedAt,
    }),
  ];
  return results.every(Boolean);
};

export const loadOnboardingAnswers = (): OnboardingAnswers | null =>
  parseOnboardingAnswers(read(ONBOARDING_KEY));

export const saveOnboardingAnswers = (answers: OnboardingAnswers): boolean =>
  write(ONBOARDING_KEY, JSON.stringify(answers));

export const clearOnboardingAnswers = (): void => {
  try {
    localStorage.removeItem(ONBOARDING_KEY);
  } catch {
    /* storage unavailable */
  }
};

export const loadSavedProfile = (): LearnerProfile | null => parseLearnerProfile(read(PROFILE_KEY));

export const loadSavedPath = (): GeneratedPath | null => parseGeneratedPath(read(PATH_KEY));

export const loadProjectCompletions = (): ProjectCompletions =>
  parseProjectCompletions(read(PROJECT_COMPLETIONS_KEY));

export const saveProjectCompletions = (completions: ProjectCompletions): boolean => {
  const ok = write(PROJECT_COMPLETIONS_KEY, JSON.stringify(completions));
  if (ok) dispatchCoreStateChanged();
  return ok;
};

export const loadSkillCompletions = (): SkillCompletions =>
  parseSkillCompletions(read(SKILL_COMPLETIONS_KEY));

export const saveSkillCompletions = (completions: SkillCompletions): boolean => {
  const ok = write(SKILL_COMPLETIONS_KEY, JSON.stringify(completions));
  if (ok) dispatchCoreStateChanged();
  return ok;
};

/**
 * Change the weekly target from Weekly review (Phase 2d): update the
 * profile (core-synced) and the saved path's pace so sidebar, dashboard,
 * settings, review and timeline all agree. Week slices are not repacked
 * here — the dashboard re-plan does that. Returns false without a profile.
 */
export const updateProfileWeeklyHours = (hours: number): boolean => {
  const profile = withWeeklyHours(loadSavedProfile(), hours, new Date().toISOString());
  if (!profile) return false;
  const path = loadSavedPath();
  const profileOk = write(PROFILE_KEY, JSON.stringify(profile));
  const pathOk = path
    ? write(PATH_KEY, JSON.stringify({
        ...path,
        weeklyHours: hours,
        profileSnapshot: { ...path.profileSnapshot, weeklyHours: hours },
      }))
    : true;
  if (profileOk && pathOk) {
    dispatchCoreStateChanged();
    dispatchCoreStateApplied();
  }
  return profileOk && pathOk;
};

export const saveProfileAndPath = (profile: LearnerProfile, path: GeneratedPath): boolean => {
  const profileOk = write(PROFILE_KEY, JSON.stringify(profile));
  const pathOk = write(PATH_KEY, JSON.stringify(path));
  if (profileOk && pathOk) dispatchCoreStateChanged();
  return profileOk && pathOk;
};

/**
 * Skills whose resource link was opened at least once on this device.
 * Used only to soften the Done guardrail: Done after opening a
 * resource is one-tap; Done with nothing opened asks once.
 */
export const parseOpenedResources = (raw: string | null): string[] => {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data)
      ? [...new Set(data.filter((item): item is string => typeof item === "string" && item !== ""))]
      : [];
  } catch {
    return [];
  }
};

export const loadOpenedResources = (): string[] =>
  parseOpenedResources(read(OPENED_RESOURCES_KEY));

export const markResourceOpened = (skillId: string): string[] => {
  const next = [...new Set([...loadOpenedResources(), skillId])];
  write(OPENED_RESOURCES_KEY, JSON.stringify(next));
  return next;
};

// --- Interview practice checklist (local-first; Phase 2c core sync) ---

export const INTERVIEW_PRACTICE_KEY = "devlearn.interviewPractice.v1";

/** Ticked practice items per skill id (brief checklist texts). */
export type InterviewPractice = Record<string, string[]>;

export const parseInterviewPractice = (raw: string | null): InterviewPractice => {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isRecord(data)) return {};
  const practice: InterviewPractice = {};
  for (const [skillId, value] of Object.entries(data).slice(0, 1000)) {
    if (skillId.length > 128) continue;
    const items = asStringArray(value).filter((item) => item.length <= 500).slice(0, 100);
    if (items.length > 0) practice[skillId] = [...new Set(items)];
  }
  return practice;
};

export const toggleInterviewPracticeItem = (
  practice: InterviewPractice,
  skillId: string,
  item: string,
): InterviewPractice => {
  const current = practice[skillId] ?? [];
  const nextItems = current.includes(item)
    ? current.filter((checked) => checked !== item)
    : [...current, item];
  const next = { ...practice };
  if (nextItems.length === 0) delete next[skillId];
  else next[skillId] = nextItems;
  return next;
};

export const loadInterviewPractice = (): InterviewPractice =>
  parseInterviewPractice(read(INTERVIEW_PRACTICE_KEY));

export const saveInterviewPractice = (practice: InterviewPractice): boolean => {
  const ok = write(INTERVIEW_PRACTICE_KEY, JSON.stringify(practice));
  if (ok) dispatchCoreStateChanged();
  return ok;
};
