import type { Skill, SkillResource } from "../types";
import { resourceLevel } from "./pathPresentation";

/**
 * Week 2 learning support: per-phase micro-checks and the "I'm stuck"
 * smaller step. Everything here is derived from data the route already
 * carries (phase skills, their labelled resources) — no invented quiz
 * questions, no answer key, no AI tutor claim.
 *
 * Micro-check results are stored locally only. Core sync maps to fixed
 * Supabase columns (learner_core_state); adding a column would need a
 * manual migration before this code could sync safely, so results stay
 * on this device for now and the UI says so.
 */

export type MicroCheckRating = "got-it" | "shaky" | "revisit";

export const MICRO_CHECK_RATING_LABELS: Record<MicroCheckRating, string> = {
  "got-it": "Got it",
  shaky: "Shaky",
  revisit: "Revisit",
};

export type MicroCheckPrompt = {
  skillId: string;
  skillTitle: string;
  prompt: string;
};

const PROMPT_ANGLES: ((title: string) => string)[] = [
  (title) =>
    `Explain ${title} in your own words — what it is, and when you would reach for it.`,
  (title) =>
    `Give one concrete example of ${title} from something you built or read, and say why it worked.`,
  (title) =>
    `What is one thing about ${title} that can go wrong or surprise you, and how would you spot it?`,
];

/**
 * Three explain-it-back prompts for a phase, spread across its skills
 * (first / middle / last in route order). A phase with fewer than three
 * skills reuses its skills from a different angle, so the check is
 * always three prompts and never invents a topic the phase did not cover.
 */
export const deriveMicroCheckPrompts = (phaseSkills: Skill[]): MicroCheckPrompt[] => {
  if (phaseSkills.length === 0) return [];
  const picks = [
    phaseSkills[0],
    phaseSkills[Math.floor((phaseSkills.length - 1) / 2)],
    phaseSkills[phaseSkills.length - 1],
  ];
  return PROMPT_ANGLES.map((angle, index) => {
    const skill = picks[index];
    return { skillId: skill.id, skillTitle: skill.title, prompt: angle(skill.title) };
  });
};

/**
 * Overall rating for a finished check: the weakest prompt decides.
 * "Got it" is only claimed when every prompt earned it; one "revisit"
 * makes the whole check a revisit suggestion, never a failure.
 */
export const overallMicroCheckRating = (
  ratings: MicroCheckRating[],
): MicroCheckRating => {
  if (ratings.includes("revisit")) return "revisit";
  if (ratings.includes("shaky")) return "shaky";
  return "got-it";
};

export type RevisitSuggestion = {
  skill: Skill;
  rating: Exclude<MicroCheckRating, "got-it">;
  /** Labelled resource to revisit with, when the skill carries one. */
  resource?: SkillResource;
};

/**
 * Specific revisit picks for shaky/revisit prompts: the exact skill,
 * with its basics-level resource first (a refresher, not the deep dive)
 * or its first labelled resource when no basics pick exists.
 */
export const revisitSuggestions = (
  prompts: MicroCheckPrompt[],
  /** Self-rating per prompt, aligned by index with `prompts`. */
  ratings: (MicroCheckRating | undefined)[],
  phaseSkills: Skill[],
): RevisitSuggestion[] => {
  const byId = new Map(phaseSkills.map((skill) => [skill.id, skill]));
  const seen = new Set<string>();
  const suggestions: RevisitSuggestion[] = [];
  for (const [index, prompt] of prompts.entries()) {
    const rating = ratings[index];
    if (!rating || rating === "got-it" || seen.has(prompt.skillId)) continue;
    const skill = byId.get(prompt.skillId);
    if (!skill) continue;
    seen.add(prompt.skillId);
    const resource =
      skill.resources.find((item) => resourceLevel(item) === "basics") ??
      skill.resources[0];
    suggestions.push({ skill, rating, resource });
  }
  return suggestions;
};

// --- Local-only result storage -------------------------------------------

export const MICRO_CHECKS_KEY = "devlearn.microChecks.v1";

export type MicroCheckResult = {
  phaseId: string;
  /** Latest self-rating per prompt skill id. */
  ratings: Record<string, MicroCheckRating>;
  overall: MicroCheckRating;
  /** ISO timestamp of the latest completed check. */
  completedAt: string;
  /** How many times this phase check has been completed (retakes count). */
  attempts: number;
};

export type MicroCheckResults = Record<string, MicroCheckResult>;

const RATINGS = new Set<string>(["got-it", "shaky", "revisit"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Parse + validate stored results; malformed entries are dropped, never fatal. */
export const parseMicroCheckResults = (raw: string | null): MicroCheckResults => {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!isRecord(data)) return {};
  const results: MicroCheckResults = {};
  for (const [phaseId, value] of Object.entries(data).slice(0, 100)) {
    if (!isRecord(value) || phaseId.length > 128) continue;
    if (typeof value.completedAt !== "string" || Number.isNaN(Date.parse(value.completedAt))) continue;
    if (typeof value.overall !== "string" || !RATINGS.has(value.overall)) continue;
    const ratings: Record<string, MicroCheckRating> = {};
    if (isRecord(value.ratings)) {
      for (const [skillId, rating] of Object.entries(value.ratings).slice(0, 50)) {
        if (typeof rating === "string" && RATINGS.has(rating)) {
          ratings[skillId] = rating as MicroCheckRating;
        }
      }
    }
    const attempts =
      typeof value.attempts === "number" && Number.isInteger(value.attempts) && value.attempts > 0
        ? value.attempts
        : 1;
    results[phaseId] = {
      phaseId,
      ratings,
      overall: value.overall as MicroCheckRating,
      completedAt: value.completedAt,
      attempts,
    };
  }
  return results;
};

/**
 * Record a completed check (pure). A retake replaces the ratings and
 * bumps the attempt count; nothing here touches skill completions, so
 * a check can never block, undo or re-plan progress.
 */
export const recordMicroCheckResult = (
  results: MicroCheckResults,
  phaseId: string,
  /** One entry per prompt; a skill can appear twice in a small phase. */
  promptRatings: { skillId: string; rating: MicroCheckRating }[],
  now: string,
): MicroCheckResults => {
  // Stored per skill (weakest rating wins) for display; the overall
  // rating still reflects every prompt the learner answered.
  const ratings: Record<string, MicroCheckRating> = {};
  for (const { skillId, rating } of promptRatings) {
    const existing = ratings[skillId];
    ratings[skillId] = existing
      ? overallMicroCheckRating([existing, rating])
      : rating;
  }
  return {
    ...results,
    [phaseId]: {
      phaseId,
      ratings,
      overall: overallMicroCheckRating(promptRatings.map((item) => item.rating)),
      completedAt: now,
      attempts: (results[phaseId]?.attempts ?? 0) + 1,
    },
  };
};

export const loadMicroCheckResults = (): MicroCheckResults => {
  try {
    return parseMicroCheckResults(localStorage.getItem(MICRO_CHECKS_KEY));
  } catch {
    return {};
  }
};

export const saveMicroCheckResults = (results: MicroCheckResults): boolean => {
  try {
    localStorage.setItem(MICRO_CHECKS_KEY, JSON.stringify(results));
    return true;
  } catch {
    return false;
  }
};

// --- "I'm stuck" smaller step --------------------------------------------

export type StuckOptionKind = "slice" | "refresher" | "tiny-build";

export type StuckOption = {
  kind: StuckOptionKind;
  title: string;
  /** Honest time label for this smaller step, in minutes. */
  minutes: number;
  detail: string;
  resource?: SkillResource;
};

const sliceDetail = (skill: Skill, resource: SkillResource | undefined): string => {
  if (!resource) {
    return `Set a 15-minute timer and re-read your notes on ${skill.title}. Stop when it rings and write one line: the part that is still fuzzy. That line is your next session's starting point.`;
  }
  switch (resource.kind) {
    case "video":
      return `Watch just the next 15 minutes of "${resource.title}" with a timer on, pausing to code along. Stop mid-video if you need to — a finished slice beats an abandoned marathon.`;
    case "docs":
      return `Open "${resource.title}" and follow only its first worked example for 15 minutes. Ignore the rest of the reference for now.`;
    case "exercise":
      return `Do the first exercise in "${resource.title}" only — 15 minutes, then stop wherever you are and note where it got hard.`;
    case "course":
      return `Do the next single lesson of "${resource.title}" — 15 minutes is enough for one lesson, not the whole module.`;
    default:
      return `Read the opening section of "${resource.title}" for 15 minutes and note the key ideas in your own words.`;
  }
};

/**
 * Smaller next steps for a stuck moment, derived only from the current
 * skill and its existing resources:
 * - a 15-minute slice of the recommended resource,
 * - a basics-refresher alternative when the skill carries one that is
 *   not already the recommendation (Indian-creator alternatives are
 *   labelled as such by the existing resource labels),
 * - a tiny-build variant of the guided-session task.
 * Dismissing returns to the plan unchanged; nothing is rescheduled.
 */
export const deriveStuckOptions = (input: {
  skill: Skill;
  resource?: SkillResource;
}): StuckOption[] => {
  const { skill, resource } = input;
  const options: StuckOption[] = [
    {
      kind: "slice",
      title: "Take a 15-minute slice",
      minutes: 15,
      detail: sliceDetail(skill, resource),
      resource,
    },
  ];
  const refresher = skill.resources.find(
    (item) => resourceLevel(item) === "basics" && item.url !== resource?.url,
  );
  if (refresher) {
    options.push({
      kind: "refresher",
      title: "Try the basics refresher instead",
      minutes: 20,
      detail: `A gentler on-ramp for ${skill.title} — same skill, foundations first. Give it about 20 minutes; you do not need to finish it to make progress.`,
      resource: refresher,
    });
  }
  options.push({
    kind: "tiny-build",
    title: "Build the tiniest version",
    minutes: 20,
    detail: `Reproduce the smallest example you can for "${skill.title}" in your own file or notebook, then change one thing on purpose to see what breaks. About 20 minutes; done when it runs, or your notes show exactly where it fails.`,
  });
  return options;
};
