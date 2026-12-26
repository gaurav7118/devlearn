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
 * and Part 1 of N labelling for skills/projects spanning multiple weeks.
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

export type PartLabel = { part: number; total: number };

/**
 * For skills/projects split across weeks, label each occurrence
 * "Part 1 of 3", "Part 2 of 3", ... so a continuation never looks like a
 * duplicate. Key: `${weekIndex}:${kind}:${id}`. Single-week items absent.
 */
export const partLabels = (path: GeneratedPath): Map<string, PartLabel> => {
  const totals = new Map<string, number>();
  for (const week of path.weeks) {
    for (const item of week.items) {
      const key = `${item.kind}:${item.id}`;
      totals.set(key, (totals.get(key) ?? 0) + 1);
    }
  }
  const labels = new Map<string, PartLabel>();
  const seen = new Map<string, number>();
  for (const week of path.weeks) {
    for (const item of week.items) {
      const key = `${item.kind}:${item.id}`;
      const total = totals.get(key) ?? 1;
      if (total <= 1) continue;
      const part = (seen.get(key) ?? 0) + 1;
      seen.set(key, part);
      labels.set(`${week.weekIndex}:${key}`, { part, total });
    }
  }
  return labels;
};

export const partLabelText = (label: PartLabel | undefined): string =>
  label ? (label.part === 1 ? `Part 1 of ${label.total}` : `Continue · Part ${label.part} of ${label.total}`) : "";

export type WeekItemPresentation = {
  /** "main" = the one actionable entry; "continuation" = slim marker. */
  role: "main" | "continuation";
  part: number;
  total: number;
  /** Hours across all week slices of this item. */
  totalHours: number;
  firstWeekIndex: number;
  lastWeekIndex: number;
  /** Week index holding the main entry (scroll target for markers). */
  mainWeekIndex: number;
};

/**
 * One actionable entry per skill/project, however many weeks it spans.
 * A skill's main entry sits in the week it starts (total hours,
 * resources, Done/Known actions); later weeks get a slim continuation
 * marker with no checkbox and no duplicate resources, so a split skill
 * never looks like two items that tick together. Projects invert this:
 * the main entry is the final part, where the brief + completion flow
 * live, and earlier parts are slim "starts here" markers.
 * Key: `${weekIndex}:${kind}:${id}` — every occurrence is present.
 */
export const weekItemPresentation = (
  path: GeneratedPath,
): Map<string, WeekItemPresentation> => {
  type Occurrence = { weekIndex: number; kind: string; id: string; hours: number };
  const byItem = new Map<string, Occurrence[]>();
  for (const week of path.weeks) {
    for (const item of week.items) {
      const key = `${item.kind}:${item.id}`;
      const list = byItem.get(key) ?? [];
      list.push({ weekIndex: week.weekIndex, kind: item.kind, id: item.id, hours: item.hours });
      byItem.set(key, list);
    }
  }
  const result = new Map<string, WeekItemPresentation>();
  for (const occurrences of byItem.values()) {
    const total = occurrences.length;
    const totalHours = Math.round(occurrences.reduce((sum, o) => sum + o.hours, 0) * 10) / 10;
    const firstWeekIndex = occurrences[0].weekIndex;
    const lastWeekIndex = occurrences[total - 1].weekIndex;
    const mainPart = occurrences[0].kind === "project" ? total : 1;
    occurrences.forEach((occurrence, index) => {
      const part = index + 1;
      result.set(`${occurrence.weekIndex}:${occurrence.kind}:${occurrence.id}`, {
        role: part === mainPart ? "main" : "continuation",
        part,
        total,
        totalHours,
        firstWeekIndex,
        lastWeekIndex,
        mainWeekIndex: occurrences[mainPart - 1].weekIndex,
      });
    });
  }
  return result;
};
