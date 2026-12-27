import type {
  ExperienceBand,
  LearningStyle,
  ResourceLevel,
  SkillGraph,
  SkillRating,
  SkillResource,
} from "../types";
import { alignToStudyDay, type GeneratedPath } from "./pathEngine";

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
  /** Hours of this item planned in this calendar week (a slice). */
  hours: number;
  /** Whole-item hours across every scheduled slice. */
  totalHours: number;
  /** True when this slice continues an item started in an earlier week. */
  continued: boolean;
  /** True when this item continues into the next week. */
  continuesNext: boolean;
  /** 1-based part number when the item splits across weeks (else 1). */
  partIndex: number;
  /** Total parts when the item splits across weeks (else 1). */
  partCount: number;
};

export type RoadmapWeek = {
  /** Calendar week index (0-based); stable key/date lookup. */
  weekIndex: number;
  startDate: string;
  /** Sequential display number (1-based calendar week). */
  displayWeek: number;
  items: RoadmapWeekItem[];
  /** Planned hours this week — never above the stated weekly pace. */
  hours: number;
};

/**
 * Roadmap calendar weeks: whole items in plan order, sliced at week
 * boundaries so no week plans more than the learner's weekly hours.
 * A long skill/project appears in each week it spans, labelled
 * continued/continues, with its whole-item total — honest splitting
 * instead of a silently overloaded week. Older saved paths (whole
 * items packed over pace, or a pace changed since generation) are
 * normalised here, so Roadmap, Today and the headline week count
 * all derive from the same calendar.
 */
export const roadmapWeeks = (path: GeneratedPath): RoadmapWeek[] => {
  const totals = new Map<string, { kind: "skill" | "project"; id: string; hours: number }>();
  const ordered: { kind: "skill" | "project"; id: string; hours: number }[] = [];
  for (const week of path.weeks) {
    for (const item of week.items) {
      const key = `${item.kind}:${item.id}`;
      const existing = totals.get(key);
      if (existing) {
        existing.hours = Math.round((existing.hours + item.hours) * 10) / 10;
      } else {
        const whole = { kind: item.kind, id: item.id, hours: item.hours };
        totals.set(key, whole);
        ordered.push(whole);
      }
    }
  }

  const weeklyHours = Math.max(1, path.weeklyHours || 1);
  const startDate = path.startDate
    ? alignToStudyDay(path.startDate, path.profileSnapshot?.studyDays)
    : "";
  const addDays = (iso: string, days: number): string => {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
  };
  const round1 = (value: number): number => Math.round(value * 10) / 10;

  const weeks: RoadmapWeek[] = [];
  const openWeek = (): RoadmapWeek => {
    const week: RoadmapWeek = {
      weekIndex: weeks.length,
      startDate: startDate ? addDays(startDate, weeks.length * 7) : "",
      displayWeek: weeks.length + 1,
      items: [],
      hours: 0,
    };
    weeks.push(week);
    return week;
  };
  let current = openWeek();
  for (const item of ordered) {
    // Pre-compute this item's slices so Part 1/2 labels know the total.
    const slices: { week: RoadmapWeek; hours: number }[] = [];
    let remaining = item.hours;
    let probe = current;
    while (remaining > 0) {
      const room = round1(weeklyHours - probe.hours);
      if (room <= 0) {
        probe = openWeek();
        continue;
      }
      const slice = round1(Math.min(remaining, room));
      slices.push({ week: probe, hours: slice });
      probe.hours = round1(probe.hours + slice);
      remaining = round1(remaining - slice);
      if (remaining > 0) probe = openWeek();
    }
    slices.forEach(({ week, hours }, index) => {
      week.items.push({
        kind: item.kind,
        id: item.id,
        hours,
        totalHours: item.hours,
        continued: index > 0,
        continuesNext: index < slices.length - 1,
        partIndex: index + 1,
        partCount: slices.length,
      });
    });
    current = probe;
  }
  return weeks.filter((week) => week.items.length > 0);
};

const RATING_AREA_LABELS: Record<string, string> = {
  python: "Python",
  apis: "APIs & backend",
  databases: "Databases",
  cloud: "Cloud & deployment",
  "ml-basics": "ML basics",
};

/** Core skills a broad area rating fast-tracks but never skips (engine rule). */
const KEPT_DESPITE_RATING: Record<string, string> = {
  "fastapi-services": "a broad APIs rating doesn't prove FastAPI/Pydantic fluency",
  embeddings: "a broad rating doesn't prove embeddings knowledge",
  "vector-databases": "a databases rating doesn't prove vector-search knowledge",
  "docker-deployment": "a cloud rating doesn't prove Docker deployment fluency",
};

/**
 * Short "why this route fits you" lines for the reveal, derived from
 * the engine's own skip reasons and the learner's ratings — so an
 * experienced developer can see what was skipped, what was kept and
 * why, instead of the plan feeling generic. At most five lines.
 */
export const personalisationSummary = (
  path: GeneratedPath,
  graph: SkillGraph,
  audience: "you" | "sample" = "you",
): string[] => {
  // The sample route describes an example learner, not the visitor,
  // so its lines must not leak second-person "your ratings" copy.
  const sample = audience === "sample";
  const skillById = new Map(graph.skills.map((skill) => [skill.id, skill]));
  const titleOf = (id: string): string => skillById.get(id)?.title ?? id;
  const lines: string[] = [];

  const ratingSkips = new Map<string, string[]>();
  const toolingSkips: string[] = [];
  for (const skipped of path.skipped) {
    const match = /you rated ([a-z-]+) as (\w+)/.exec(skipped.reason);
    if (match) {
      const key = `${RATING_AREA_LABELS[match[1]] ?? match[1]} ${match[2]}`;
      ratingSkips.set(key, [...(ratingSkips.get(key) ?? []), titleOf(skipped.skillId)]);
    } else {
      toolingSkips.push(titleOf(skipped.skillId));
    }
  }
  if (ratingSkips.size > 0) {
    const parts = [...ratingSkips.entries()].map(
      ([area, titles]) => `${area} (${titles.join(", ")})`,
    );
    lines.push(`Skipped from ${sample ? "their" : "your"} ratings: ${parts.join("; ")}.`);
  }
  if (toolingSkips.length > 0) {
    lines.push(
      `Skipped ${toolingSkips.join(", ")} — treated as known tooling for an experienced professional.`,
    );
  }

  const ratings = path.profileSnapshot?.ratings ?? {};
  for (const skillId of path.skillIds) {
    const why = KEPT_DESPITE_RATING[skillId];
    const ratingKey = skillById.get(skillId)?.ratingKey;
    const rating = ratingKey ? ratings[ratingKey] : undefined;
    if (why && (rating === "comfortable" || rating === "strong")) {
      lines.push(
        sample
          ? `Kept ${titleOf(skillId)}, fast-tracked — ${why}. They can mark it known in the roadmap if they already use it.`
          : `Kept ${titleOf(skillId)}, fast-tracked — ${why}. Mark it known in the roadmap if you already use it.`,
      );
      break;
    }
  }

  const firstSkillId = path.skillIds[0];
  const firstSkill = firstSkillId ? skillById.get(firstSkillId) : undefined;
  if (firstSkill && !firstSkill.ratingKey) {
    lines.push(
      sample
        ? `Starts with ${firstSkill.title} because it wasn't rated in onboarding — core for this route, and they can skip it in one tap with "I know this" if it is already familiar.`
        : `Starts with ${firstSkill.title} because it wasn't rated in onboarding — core for this route, and one tap to skip with "I know this" if it's already familiar.`,
    );
  }

  const studyDays = path.profileSnapshot?.studyDays ?? [];
  if (studyDays.length > 0) {
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    lines.push(
      `Fitted to ${path.weeklyHours}h/week on ${studyDays.map((d) => dayNames[d]).join(" · ")} — long skills and projects span several weeks instead of overloading one.`,
    );
  }
  return lines.slice(0, 5);
};

/** Quiet pace hint for an item longer than one week at the learner's pace. */
export const paceHint = (hours: number, weeklyHours: number): string => {
  if (weeklyHours <= 0 || hours <= weeklyHours) return "";
  const weeks = Math.ceil(hours / weeklyHours);
  return `about ${weeks} weeks at your pace`;
};
