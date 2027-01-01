/**
 * Clarity labels (2027-01-01): action buttons name their object.
 *
 * "Do that first" / "I know that too" / "I know this — skip" were
 * three similar this/that actions with three different targets, and
 * learners had to decode which skill each one acted on. Every label
 * here carries a short skill name; full titles stay in aria-labels.
 */

/**
 * Short, still-identifiable skill name for button labels:
 * "SQL basics: query, join, aggregate" -> "SQL basics",
 * "Linear algebra intuition (vectors, matrices)" -> "Linear algebra
 * intuition", long names truncate on a word boundary.
 */
export const shortSkillName = (title: string, maxLength = 40): string => {
  const beforeColon = title.split(":")[0].trim();
  const withoutParen = beforeColon.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const base = withoutParen.length >= 8 ? withoutParen : beforeColon;
  if (base.length <= maxLength) return base;
  const cut = base.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 12 ? cut.slice(0, lastSpace) : cut).trim()}…`;
};

const joinNames = (names: string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** Prerequisite warning naming what is missing, e.g. "Needs Probability & statistics essentials first — not done yet." */
export const prerequisiteWarningText = (missingTitles: string[]): string => {
  if (missingTitles.length === 0) return "";
  return `Needs ${joinNames(missingTitles.map((title) => shortSkillName(title)))} first — not done yet.`;
};

/** Jump-to-prerequisite action, e.g. "Go to Probability & statistics essentials". */
export const goToPrerequisiteLabel = (missingTitles: string[]): string =>
  missingTitles.length === 0
    ? ""
    : `Go to ${shortSkillName(missingTitles[0])}${missingTitles.length > 1 ? ` +${missingTitles.length - 1} more` : ""}`;

/** Claim-prerequisites-known action, e.g. "I already know Probability & statistics essentials". */
export const knowPrerequisiteLabel = (missingTitles: string[]): string =>
  missingTitles.length === 0
    ? ""
    : `I already know ${joinNames(missingTitles.map((title) => shortSkillName(title)))}`;

/**
 * Skip-current-skill visible label (declutter 1 Jan 2027): short,
 * because it sits inside the named skill's own card; the full skill
 * name stays in the button aria-label/title at both call sites.
 */
export const skipSkillLabel = (_title: string): string => "Skip — I know it";

/** Phase-check sample disclosure, count dynamic (prompts are samples, not every skill). */
export const microCheckSampleLabel = (count: number): string =>
  `Quick check — ${count} sample question${count === 1 ? "" : "s"} from this phase`;

export type PhaseSkillWeek = {
  skillId: string;
  /** First scheduled display week, null when not in the week plan (pinned done/known). */
  firstWeek: number | null;
  lastWeek: number | null;
  /** "Week 1", "Weeks 1–2" for split skills, "" when unscheduled. */
  weekLabel: string;
};

/**
 * Which week(s) each phase skill is scheduled in, derived from the
 * actual plan occurrences — a skill split across weeks shows the
 * range, so "Foundations 0/4" can be reconciled with Week 1 showing
 * only three rows.
 */
export const phaseSkillWeeks = (
  weeks: { displayWeek: number; items: { kind: string; id: string }[] }[],
  skillIds: string[],
): PhaseSkillWeek[] =>
  skillIds.map((skillId) => {
    const scheduled = weeks
      .filter((week) => week.items.some((item) => item.kind === "skill" && item.id === skillId))
      .map((week) => week.displayWeek);
    if (scheduled.length === 0) {
      return { skillId, firstWeek: null, lastWeek: null, weekLabel: "" };
    }
    const firstWeek = Math.min(...scheduled);
    const lastWeek = Math.max(...scheduled);
    return {
      skillId,
      firstWeek,
      lastWeek,
      weekLabel: firstWeek === lastWeek ? `Week ${firstWeek}` : `Weeks ${firstWeek}–${lastWeek}`,
    };
  });
