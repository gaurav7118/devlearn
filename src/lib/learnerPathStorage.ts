import type {
  CurrentRole,
  DepthPreference,
  ExperienceBand,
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
});

const EXPERIENCE_BANDS = new Set(["student", "0-2", "2-5", "5+"]);
const ROLES = new Set(["backend", "frontend", "fullstack", "data", "devops", "student", "other"]);
const RATINGS = new Set(["none", "basic", "comfortable", "strong"]);
const STYLES = new Set(["projects", "videos", "docs", "mixed"]);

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
    timelineMonths: [3, 6, 9, 12].includes(timeline) ? timeline : 6,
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
      return true; // stack is multi-select; empty is a valid answer
    case 3:
      return RATING_KEYS.every((key) => answers.ratings[key] !== undefined);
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
    ratings: { ...answers.ratings },
    goal: answers.goal,
    timelineMonths: answers.timelineMonths,
    weeklyHours: answers.weeklyHours,
    ...(answers.studyDays.length ? { studyDays: [...answers.studyDays].sort() } : {}),
    learningStyle: answers.learningStyle,
    freeOnly: true,
    depthPreference: answers.depthPreference as DepthPreference,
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

export const saveProfileAndPath = (profile: LearnerProfile, path: GeneratedPath): boolean => {
  const profileOk = write(PROFILE_KEY, JSON.stringify(profile));
  const pathOk = write(PATH_KEY, JSON.stringify(path));
  return profileOk && pathOk;
};
