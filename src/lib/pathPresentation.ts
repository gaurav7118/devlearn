import type { LearningStyle, SkillResource } from "../types";
import type { GeneratedPath } from "./pathEngine";

/**
 * Presentation helpers for the custom-path view (Phase 2a feedback).
 * Pure functions, kept out of the page component so they are testable:
 * resource ordering by learning style, and Part 1 of N labelling for
 * skills/projects that span multiple weeks.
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

/** Order a skill's resources for the learner's style. First = recommended primary. */
export const orderResources = (
  resources: SkillResource[],
  learningStyle: LearningStyle,
): SkillResource[] => {
  const order = KIND_ORDER[learningStyle] ?? KIND_ORDER.mixed;
  return [...resources].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
};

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
