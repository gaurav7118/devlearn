/**
 * Roadmap week-list expansion + resource-hours honesty helpers.
 *
 * A skill split across weeks (Part 1 / Part 2) is one skill for
 * completion/skip, but each weekly occurrence expands independently:
 * keying expansion by skill id alone opened every part at once.
 * The week list is also a single-open accordion — opening one
 * occurrence collapses the previously open one.
 */

export const skillOccurrenceKey = (
  weekIndex: number,
  skillId: string,
  partIndex: number,
): string => `${weekIndex}:${skillId}:${partIndex}`;

/** Single-open accordion toggle: same key closes, new key replaces. */
export const toggleAccordionKey = (
  current: string | null,
  key: string,
): string | null => (current === key ? null : key);

/** Continuation parts (Part 2+) show guidance, not the full list again. */
export const isContinuationPart = (partIndex: number, partCount: number): boolean =>
  partCount > 1 && partIndex > 1;

const trimHours = (hours: number): string =>
  Number.isInteger(hours) ? String(hours) : hours.toFixed(1);

/**
 * Honest partial-use guidance when the recommended resource is longer
 * than the hours actually allocated to the skill (basic-rating scaling
 * shrinks allocation to 0.6x, so a ~5h course can sit inside a 3.6h
 * skill). Returns "" when the resource fits the allocation.
 */
export const partialResourceGuidance = (
  resourceHours: number | undefined,
  allocatedHours: number,
  kind: string,
): string => {
  if (!resourceHours || allocatedHours <= 0) return "";
  // Small overruns are normal rounding; only flag material mismatch.
  if (resourceHours <= allocatedHours * 1.1) return "";
  const verb =
    kind === "video" || kind === "course"
      ? "Use the selected chapters/sections you need"
      : "Use the sections you need";
  return `Planned ~${trimHours(allocatedHours)}h for this skill — ${verb.toLowerCase()} of this ~${trimHours(resourceHours)}h resource, not all of it.`;
};
