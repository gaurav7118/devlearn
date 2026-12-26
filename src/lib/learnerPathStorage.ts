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

/**
 * Local-first storage for custom paths (Phase 2a).
 * Plan before sign-in, full local use: onboarding answers autosave so a
 * refresh resumes where the learner left off; the finished profile + path
 * live under their own namespaced keys and never touch legacy progress keys.
 * Supabase sync of these payloads is Phase 2c.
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
  timelineMonths: 6,
  weeklyHours: 5,
  studyDays: [],
  depthPreference: "",
  learningStyle: "mixed",
  interviewTargetRole: "",
  interviewCompanyType: "",
  interviewWeeks: 4,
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
    stack.has("node") || stack.has("spring") || stack.has("java") || stack.has("go")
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
  if (role === "data") relevant.add("ml-basics");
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
  const timeline = typeof data.timelineMonths === "number" ? data.timelineMonths : 6;
  const hours = typeof data.weeklyHours === "number" ? data.weeklyHours : 5;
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
    stack: asStringArray(data.stack),
    ratings,
    timelineMonths: [1, 2, 3, 6, 9, 12].includes(timeline) ? timeline : 6,
    weeklyHours: hours >= 1 && hours <= 40 ? hours : 5,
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
      : 4,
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
      return answers.timelineMonths > 0 && answers.weeklyHours > 0;
    case 5:
      return answers.depthPreference !== "";
    default:
      return true;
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
  if (!isRecord(data) || data.version !== 1) return null;
  if (typeof data.goal !== "string" || data.goal === "") return null;
  if (typeof data.experienceBand !== "string" || !EXPERIENCE_BANDS.has(data.experienceBand)) return null;
  if (typeof data.currentRole !== "string" || !ROLES.has(data.currentRole)) return null;
  if (typeof data.timelineMonths !== "number" || data.timelineMonths <= 0) return null;
  if (typeof data.weeklyHours !== "number" || data.weeklyHours <= 0) return null;
  if (data.depthPreference !== "core" && data.depthPreference !== "depth") return null;
  const ratings: Record<string, SkillRating> = {};
  if (isRecord(data.ratings)) {
    for (const [key, value] of Object.entries(data.ratings)) {
      if (typeof value === "string" && RATINGS.has(value)) ratings[key] = value as SkillRating;
    }
  }
  return {
    version: 1,
    experienceBand: data.experienceBand as ExperienceBand,
    currentRole: data.currentRole as CurrentRole,
    stack: asStringArray(data.stack),
    ratings,
    goal: data.goal,
    timelineMonths: data.timelineMonths,
    weeklyHours: data.weeklyHours,
    ...(asDayArray(data.studyDays).length ? { studyDays: asDayArray(data.studyDays) } : {}),
    learningStyle:
      typeof data.learningStyle === "string" && STYLES.has(data.learningStyle)
        ? (data.learningStyle as LearningStyle)
        : "mixed",
    freeOnly: true,
    depthPreference: data.depthPreference,
    ...(typeof data.templateId === "string" ? { templateId: data.templateId } : {}),
    ...(parseInterviewProfile(data.interview)
      ? { interview: parseInterviewProfile(data.interview) as InterviewProfile }
      : {}),
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
  };
};

/** Light structural validation of a saved generated path (full shape is engine-owned). */
export const parseGeneratedPath = (raw: string | null): GeneratedPath | null => {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  if (typeof data.goalId !== "string" || typeof data.graphVersion !== "string") return null;
  if (!Array.isArray(data.weeks) || !Array.isArray(data.skillIds) || !Array.isArray(data.projectIds)) {
    return null;
  }
  if (typeof data.totalWeeks !== "number" || typeof data.totalHours !== "number") return null;
  if (!isRecord(data.profileSnapshot)) return null;
  return data as unknown as GeneratedPath;
};

// --- Project completion + validation (local only; Supabase sync is Phase 2c) ---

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
  for (const [projectId, value] of Object.entries(data)) {
    if (!isRecord(value)) continue;
    completions[projectId] = {
      projectId,
      checkedItems: asStringArray(value.checkedItems),
      evidenceUrl: typeof value.evidenceUrl === "string" ? value.evidenceUrl : "",
      notes: typeof value.notes === "string" ? value.notes : "",
      selfValidated: value.selfValidated === true,
      completedAt: typeof value.completedAt === "string" ? value.completedAt : "",
    };
  }
  return completions;
};

// --- Skill completion (local only; Supabase sync is Phase 2c) ---

export type SkillState = "todo" | "done" | "known";

export type SkillCompletion = {
  skillId: string;
  /** ISO timestamp when marked done/known. */
  completedAt: string;
  /**
   * "done" = completed through learning; "known" = skipped because the
   * learner already knows it. Absent in records written before this
   * field existed — those are "done" (backward compatible).
   */
  state?: "done" | "known";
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
  for (const [skillId, value] of Object.entries(data)) {
    if (!isRecord(value)) continue;
    if (typeof value.completedAt !== "string" || value.completedAt === "") continue;
    if (value.state !== undefined && value.state !== "done" && value.state !== "known") continue;
    completions[skillId] = {
      skillId,
      completedAt: value.completedAt,
      state: value.state === "known" ? "known" : "done",
    };
  }
  return completions;
};

/** State of one skill from its record; no record = still to do. */
export const skillStateOf = (
  completions: SkillCompletions,
  skillId: string,
): SkillState => {
  const record = completions[skillId];
  if (!record) return "todo";
  return record.state === "known" ? "known" : "done";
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
  setSkillState(completions, skillId, completions[skillId] ? "todo" : "done", now);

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

export const saveProjectCompletions = (completions: ProjectCompletions): boolean =>
  write(PROJECT_COMPLETIONS_KEY, JSON.stringify(completions));

export const loadSkillCompletions = (): SkillCompletions =>
  parseSkillCompletions(read(SKILL_COMPLETIONS_KEY));

export const saveSkillCompletions = (completions: SkillCompletions): boolean =>
  write(SKILL_COMPLETIONS_KEY, JSON.stringify(completions));

export const saveProfileAndPath = (profile: LearnerProfile, path: GeneratedPath): boolean => {
  const profileOk = write(PROFILE_KEY, JSON.stringify(profile));
  const pathOk = write(PATH_KEY, JSON.stringify(path));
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

// --- Interview practice checklist (local only) ---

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
  for (const [skillId, value] of Object.entries(data)) {
    const items = asStringArray(value);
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

export const saveInterviewPractice = (practice: InterviewPractice): boolean =>
  write(INTERVIEW_PRACTICE_KEY, JSON.stringify(practice));
