import type { Skill, SkillResource } from "../types";

/**
 * Guided session derivation for the Today card. The audit found the
 * first task was "open generic docs" with no checklist or done-when;
 * this turns any focus skill + its recommended resource into one
 * concrete ~45-minute session. Pure and data-driven — no per-skill
 * hardcoding — so every skill benefits, not just the first.
 */

export type GuidedSession = {
  skillId: string;
  skillTitle: string;
  /** Planned minutes for this sitting (~45, scaled to the learner's session budget). */
  minutes: number;
  resourceTitle: string;
  resourceUrl: string;
  /** How to use the resource in this sitting (section/chapters, not "read everything"). */
  resourceGuide: string;
  checklist: string[];
  task: string;
  doneWhen: string[];
};

/** Minutes per sitting: weekly budget split over study days, clamped to a humane 30–60. */
export const sessionMinutes = (weeklyHours: number, studyDays?: number[]): number => {
  const days = studyDays && studyDays.length > 0 ? studyDays.length : 3;
  const budget = (Math.max(1, weeklyHours) * 60) / days;
  const rounded = Math.round(budget / 5) * 5;
  return Math.min(60, Math.max(30, rounded));
};

/**
 * Deep-link a video resource when its curated title carries a start
 * timestamp ("start 00:05:35"), so the learner lands at the content,
 * not the intro skit.
 */
export const resourceDeepLink = (resource: SkillResource): string => {
  if (resource.kind !== "video") return resource.url;
  const match = /(?:start|skip to|from)\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/i.exec(resource.title);
  if (!match) return resource.url;
  const seconds =
    match[3] !== undefined
      ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
      : Number(match[1]) * 60 + Number(match[2]);
  if (!seconds) return resource.url;
  const separator = resource.url.includes("?") ? "&" : "?";
  return `${resource.url}${separator}t=${seconds}s`;
};

const guideFor = (resource: SkillResource | undefined, minutes: number): string => {
  if (!resource) return "Work from the skill brief in your roadmap.";
  switch (resource.kind) {
    case "video":
      return `Watch the first ~${Math.max(15, minutes - 15)} minutes (use chapters if present), pausing to code along — not the whole video in one sitting.`;
    case "docs":
      return "Open the Getting started / tutorial section (not the reference index) and follow its first worked example end to end.";
    case "exercise":
      return "Start the first exercise set; aim to finish the opening problems, not the whole set.";
    case "course":
      return "Do the first lesson/module only, including its checks — stop at the module boundary.";
    default:
      return "Read the opening sections and take notes on the key ideas in your own words.";
  }
};

export const deriveGuidedSession = (input: {
  skill: Skill;
  resource?: SkillResource;
  weeklyHours: number;
  studyDays?: number[];
}): GuidedSession => {
  const { skill, resource } = input;
  const minutes = sessionMinutes(input.weeklyHours, input.studyDays);
  return {
    skillId: skill.id,
    skillTitle: skill.title,
    minutes,
    resourceTitle: resource?.title ?? skill.title,
    resourceUrl: resource ? resourceDeepLink(resource) : "",
    resourceGuide: guideFor(resource, minutes),
    checklist: [
      `Open the resource and set a ${minutes}-minute timer`,
      guideFor(resource, minutes),
      "Write 3 lines in your own words: what it is, when you'd use it, one thing that surprised you",
      "Note one question you still have — it becomes your next session's starting point",
    ],
    task: `Tiny build: reproduce the smallest example from the resource in your own file/notebook for "${skill.title}" and change one thing on purpose to see what breaks.`,
    doneWhen: [
      "You can explain the core idea out loud without looking",
      "Your tiny example runs (or your notes show exactly where it fails)",
      "You know the one question you'll start with next time",
    ],
  };
};

/** A plan is "fresh" until any skill/project progress exists. */
export const isFreshPlan = (
  skillCompletionCount: number,
  projectCompletionCount: number,
): boolean => skillCompletionCount === 0 && projectCompletionCount === 0;
