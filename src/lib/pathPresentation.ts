import type {
  ExperienceBand,
  LearningStyle,
  ResourceLevel,
  SkillRating,
  SkillResource,
} from "../types";
import type { GeneratedPath } from "./pathEngine";

/**
 * Presentation helpers for the custom-path view (Phase 2a feedback).
 * Pure functions, kept out of the page component so they are testable:
 * resource ordering by learning style and level, playback-speed tips,
 * and whole-item week grouping for the Roadmap view.
 */

const KIND_ORDER: Record<LearningStyle, SkillResource["kind"][]> = {
  // Video-first: easier to start, people click videos more. Quality is a
  // curation property of the data; ordering never promotes a weak resource
  // that is not already in the graph.
  videos: ["video", "course", "exercise", "docs", "article"],
  mixed: ["video", "course", "exercise", "docs", "article"],
  projects: ["exercise", "course", "video", "docs", "article"],
  docs: ["docs", "article", "course", "exercise", "video"],
};

/** Learner context for level-aware ordering (from the saved profile). */
export type LearnerContext = {
  experienceBand?: ExperienceBand;
  /** Onboarding rating for this skill's area, when the skill has one. */
  rating?: SkillRating;
};

export const resourceLevel = (resource: SkillResource): ResourceLevel =>
  resource.level ?? "core";

/**
 * True when basics should be demoted for this learner. An explicit
 * none/basic rating wins over the experience band: a 5+ year developer
 * who rated Python "none" still starts from basics for Python.
 */
export const isExperiencedFor = (context: LearnerContext = {}): boolean => {
  if (context.rating === "none" || context.rating === "basic") return false;
  if (context.rating === "comfortable" || context.rating === "strong") return true;
  return context.experienceBand === "2-5" || context.experienceBand === "5+";
};

const LEVEL_ORDER_FRESHER: ResourceLevel[] = ["basics", "core", "deep"];
const LEVEL_ORDER_EXPERIENCED: ResourceLevel[] = ["core", "deep", "basics"];

/**
 * Order a skill's resources for the learner. First = recommended primary.
 * Level band first (freshers: basics first, long courses welcome;
 * experienced: core/deep first, basics last as a refresher — never
 * primary, never hidden), learning-style kind order within each band.
 */
export const orderResources = (
  resources: SkillResource[],
  learningStyle: LearningStyle,
  context: LearnerContext = {},
): SkillResource[] => {
  const kindOrder = KIND_ORDER[learningStyle] ?? KIND_ORDER.mixed;
  const levelOrder = isExperiencedFor(context)
    ? LEVEL_ORDER_EXPERIENCED
    : LEVEL_ORDER_FRESHER;
  return [...resources].sort((a, b) => {
    const byLevel =
      levelOrder.indexOf(resourceLevel(a)) - levelOrder.indexOf(resourceLevel(b));
    if (byLevel !== 0) return byLevel;
    return kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind);
  });
};

/** Small level label for the UI; empty when it adds no information. */
export const levelLabel = (
  resource: SkillResource,
  context: LearnerContext = {},
): string => {
  const level = resourceLevel(resource);
  if (level === "basics") return isExperiencedFor(context) ? "Basics refresher" : "Basics";
  if (level === "deep") return "Deep";
  return "";
};

/**
 * Playback-speed tip for video resources, where it genuinely helps.
 * Returns "" when no tip is worth showing (keep the UI quiet).
 */
export const speedTipFor = (
  resource: SkillResource,
  context: LearnerContext = {},
): string => {
  if (resource.kind !== "video") return "";
  const level = resourceLevel(resource);
  const experienced = isExperiencedFor(context);
  const long = (resource.hours ?? 0) >= 8;
  if (level === "deep") return "Watch at 1x — dense material";
  if (level === "basics" && experienced) return "Watch at 1.5–2x";
  if (level === "basics") {
    return long ? "Use the chapters · 1x, code along" : "1x, code along";
  }
  if (long) return "Use the chapters · try 1.25x";
  if (experienced && (resource.hours ?? 0) >= 2) return "Try 1.25x";
  return "";
};

export type PresentedResource = {
  resource: SkillResource;
  /** First in the ordered list — the recommended primary. */
  recommended: boolean;
  levelLabel: string;
  speedTip: string;
};

/**
 * A skill's resources ordered for the learner, with display labels
 * attached. Shared by Roadmap and the dashboard Today card so both
 * surfaces show the same pick-one options in the same order with the
 * same labels — Today just collapses everything after the primary.
 */
export const presentedResources = (
  resources: SkillResource[],
  learningStyle: LearningStyle,
  context: LearnerContext = {},
): PresentedResource[] =>
  orderResources(resources, learningStyle, context).map((resource, index) => ({
    resource,
    recommended: index === 0,
    levelLabel: levelLabel(resource, context),
    speedTip: speedTipFor(resource, context),
  }));

export type RoadmapWeekItem = {
  kind: "skill" | "project";
  id: string;
  /** Whole-item hours across every scheduled slice. */
  hours: number;
};

export type RoadmapWeek = {
  /** Original week index where this group starts (stable key/date lookup). */
  weekIndex: number;
  startDate: string;
  /** Sequential display number; weeks with no starting items disappear. */
  displayWeek: number;
  items: RoadmapWeekItem[];
  /** Sum of whole items starting in this week. */
  hours: number;
};

/**
 * Roadmap grouping: every skill/project appears exactly once, as a full
 * actionable entry in the week it starts, with its whole-item hours.
 * The engine may slice a long item across weeks for scheduling, but the
 * learner never sees part rows or continuation markers — those read as
 * dead ends. Weeks where nothing starts are omitted and the remaining
 * display weeks renumber sequentially.
 */
export const roadmapWeeks = (path: GeneratedPath): RoadmapWeek[] => {
  const totals = new Map<string, number>();
  for (const week of path.weeks) {
    for (const item of week.items) {
      const key = `${item.kind}:${item.id}`;
      totals.set(key, Math.round(((totals.get(key) ?? 0) + item.hours) * 10) / 10);
    }
  }
  const seen = new Set<string>();
  const groups: RoadmapWeek[] = [];
  for (const week of path.weeks) {
    const items: RoadmapWeekItem[] = [];
    for (const item of week.items) {
      const key = `${item.kind}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ kind: item.kind, id: item.id, hours: totals.get(key) ?? item.hours });
    }
    if (items.length === 0) continue;
    groups.push({
      weekIndex: week.weekIndex,
      startDate: week.startDate,
      displayWeek: groups.length + 1,
      items,
      hours: Math.round(items.reduce((sum, item) => sum + item.hours, 0) * 10) / 10,
    });
  }
  return groups;
};

/** Quiet pace hint for an item longer than one week at the learner's pace. */
export const paceHint = (hours: number, weeklyHours: number): string => {
  if (weeklyHours <= 0 || hours <= weeklyHours) return "";
  const weeks = Math.ceil(hours / weeklyHours);
  return `about ${weeks} weeks at your pace`;
};
