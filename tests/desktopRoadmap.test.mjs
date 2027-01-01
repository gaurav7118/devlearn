import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { formatPhaseMetaLabel, nextSkill, phaseScheduleMeta, skillScheduleHours } =
  require("../node_modules/.cache/devlearn-tests/lib/roadmapSummary.js");
const { setSkillPartDone } =
  require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");

// Non-default learner: 8 hrs/week, split skills across weeks, so the
// summary/meta derivations cannot pass on default-plan values.
const skill = (id, phase, hours) => ({
  id,
  title: `Skill ${id} with a deliberately long descriptive title`,
  domain: "test",
  phase,
  difficulty: 1,
  estimatedHours: hours,
  prerequisites: [],
  goalTags: ["goal"],
  core: true,
  resources: [{ title: `${id} video`, url: `https://example.com/${id}`, kind: "video", free: true, hours: 2, level: "basics" }],
});

const graph = {
  version: "test",
  phases: [
    { id: "foundations", title: "Foundations", domain: "test" },
    { id: "build", title: "Build", domain: "test" },
  ],
  skills: [skill("a", "foundations", 6), skill("b", "foundations", 10), skill("c", "build", 4)],
  projects: [],
  goals: [],
};

const profile = {
  version: 1,
  experienceBand: "experienced",
  currentRole: "full-stack",
  stack: ["python"],
  ratings: {},
  goal: "goal",
  timelineMonths: 6,
  weeklyHours: 8,
  learningStyle: "mixed",
  freeOnly: true,
  depthPreference: "depth",
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
};

const path = {
  version: 1,
  graphVersion: "test",
  goalId: "goal",
  templateId: "core",
  depthPreference: "depth",
  profileSnapshot: profile,
  startDate: "2027-01-04",
  estimatedEndDate: "2027-01-31",
  totalWeeks: 3,
  totalHours: 20,
  weeklyHours: 8,
  fitsTimeline: true,
  requiredWeeklyHours: 8,
  weeks: [
    { weekIndex: 0, startDate: "2027-01-04", items: [{ kind: "skill", id: "a", hours: 6 }, { kind: "skill", id: "b", hours: 2 }], skillIds: ["a", "b"], projectIds: [], hours: 8 },
    { weekIndex: 1, startDate: "2027-01-11", items: [{ kind: "skill", id: "b", hours: 8 }], skillIds: ["b"], projectIds: [], hours: 8 },
    { weekIndex: 2, startDate: "2027-01-18", items: [{ kind: "skill", id: "c", hours: 4 }], skillIds: ["c"], projectIds: [], hours: 4 },
  ],
  skillIds: ["a", "b", "c"],
  projectIds: [],
  completedSkillIds: [],
  completedProjectIds: [],
  skipped: [],
  trimmed: [],
  messages: [],
};

test("phase meta derives week span + hours from the learner's slicing", () => {
  const meta = phaseScheduleMeta(path, graph);
  assert.equal(meta.get("foundations").label, "Weeks 1–2 · ~16h");
  assert.equal(meta.get("build").label, "Week 3 · ~4h");
  assert.equal(formatPhaseMetaLabel(null, null, 4.6), "~5h");
  assert.equal(formatPhaseMetaLabel(2, 2, 0.4), "Week 2 · ~1h");
  // Pinned completed skills (re-plan) keep their size via graph hours.
  const pinned = phaseScheduleMeta(
    { ...path, skillIds: ["c"], completedSkillIds: ["a", "b"], weeks: [path.weeks[2]] },
    graph,
  );
  assert.equal(pinned.get("foundations").label, "~16h");
});

test("next skill follows soft-gate week order, parts and banked work", () => {
  assert.equal(nextSkill(path, {}, graph).skillId, "a");
  const aDone = { a: { skillId: "a", completedAt: "2027-01-05T10:00:00.000Z" } };
  const next = nextSkill(path, aDone, graph);
  assert.deepEqual(
    [next.skillId, next.week, next.partIndex, next.partCount],
    ["b", 1, 1, 2],
  );
  // Part 1 ticked: next points at Part 2 in Week 2.
  const part1 = setSkillPartDone(aDone, "b", 1, 2, true, "2027-01-06T10:00:00.000Z");
  const part2 = nextSkill(path, part1, graph);
  assert.deepEqual([part2.skillId, part2.week, part2.partIndex], ["b", 2, 2]);
  // Banked future work does not become "next" while Week 1 is open.
  const banked = { ...aDone, c: { skillId: "c", completedAt: "2027-01-05T11:00:00.000Z" } };
  assert.equal(nextSkill(path, banked, graph).skillId, "b");
  // Everything resolved: no next skill (strip shows projects/complete).
  const all = {
    ...banked,
    b: { skillId: "b", completedAt: "2027-01-07T10:00:00.000Z" },
  };
  assert.equal(nextSkill(path, all, graph), null);
});

test("skill hours sum scheduled slices (split skills reconcile with phase meta)", () => {
  const hours = skillScheduleHours(path);
  assert.equal(hours.get("a"), 6);
  assert.equal(hours.get("b"), 10); // 2h + 8h parts
  assert.equal(hours.get("c"), 4);
});

test("summary strip + Option C hero/compact rows are wired", () => {
  const page = readFileSync(new URL("../src/pages/MyPathPage.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
  // Strip sits between the Phases heading and the list, all values derived.
  const strip = page.slice(page.indexOf('className="mypath-section">Phases'), page.indexOf('className="mypath-phases"'));
  assert.match(strip, /mypath-next-strip/);
  assert.match(strip, /Week \{progress\.currentWeek\} of \{progress\.totalWeeks\}/);
  assert.match(strip, /upcomingSkill\.title/);
  assert.match(strip, /\{progress\.percent\}% done/);
  assert.match(strip, /timeline\.projectedFinishDate/);
  assert.match(strip, /Route complete/);
  assert.match(strip, /finish your proof projects/);
  // Option C: current phase is the hero and opens by default at
  // every width (phones too); collapse stays the learner's.
  assert.match(page, /livePhases\.find\(\(phase\) => phase\.current\)/);
  assert.doesNotMatch(page, /matchMedia\("\(min-width: 1024px\)"\)/);
  assert.match(page, /phase-hero-eyebrow/);
  assert.match(page, /Current phase\{meta \? ` · \$\{meta\.label\}` : ""\}/);
  // Next skill highlighted in the hero, same derivation as strip.
  assert.match(page, /upcomingSkill\?\.skillId === skillId/);
  assert.match(page, /phase-skill-next-tag">Next</);
  // Skill rows are actionable: tap scrolls to Week by week.
  assert.match(page, /className="phase-skill-row"/);
  assert.match(page, /onClick=\{\(\) => scrollToSkill\(skillId\)\}/);
  // Compact rows: inline meta + progress dots; no empty track.
  assert.match(page, /phase-dots/);
  assert.match(page, /\{phase\.percent > 0 && \(/);
  assert.match(page, /mypath-phase-meta/);
  assert.match(css, /\.phase-skill-row\{[^}]*min-height:44px/);
  assert.match(css, /\.mypath-phases button\.mypath-phase-main\{[^}]*min-height:52px/);
  assert.match(css, /@media\(max-width:640px\)\{[^}]*\.phase-dots\{display:none\}/s);
  // Mobile: strip wraps, long next-skill names break, 44px link target.
  assert.match(css, /\.mypath-next-strip\{[^}]*flex-wrap:wrap/);
  assert.match(css, /\.mypath-next-skill\{[^}]*overflow-wrap:anywhere/);
  assert.match(css, /\.mypath-next-link\{[^}]*min-height:44px/);
  assert.match(css, /\.mypath-phase-meta\{[^}]*white-space:nowrap/);
});
