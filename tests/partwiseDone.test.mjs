import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  completedSkillParts,
  isPartialSkillCompletion,
  parseSkillCompletions,
  setSkillPartDone,
  setSkillState,
  skillPartStateOf,
  skillStateOf,
} = require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");
const {
  dynamicWeekDates,
  incompletePrerequisites,
  pathProgress,
  phaseProgress,
  resolvedSkillIds,
  skillPartState,
  skillState,
  softGateProgress,
  todayFocus,
} = require("../node_modules/.cache/devlearn-tests/lib/pathProgress.js");
const { emptyCoreState, mergeCoreState, parseCoreState } =
  require("../node_modules/.cache/devlearn-tests/lib/coreStateSync.js");
const { nextSkillIdFromCoreState } =
  require("../node_modules/.cache/devlearn-tests/lib/weeklyEmail.js");

const skill = (id, phase, hours, prerequisites = []) => ({
  id,
  title: `Skill ${id}`,
  domain: "test",
  phase,
  difficulty: 1,
  estimatedHours: hours,
  prerequisites,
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
  skills: [
    skill("a", "foundations", 3),
    skill("b", "foundations", 4, ["a"]),
    skill("c", "build", 6, ["b"]),
    skill("d", "build", 2),
  ],
  projects: [],
  goals: [],
};

const profile = {
  version: 1,
  experienceBand: "student",
  currentRole: "student",
  stack: [],
  ratings: {},
  goal: "goal",
  timelineMonths: 3,
  weeklyHours: 5,
  learningStyle: "mixed",
  freeOnly: true,
  depthPreference: "core",
  createdAt: "2026-12-07T00:00:00.000Z",
  updatedAt: "2026-12-07T00:00:00.000Z",
};

// Calendar at 5h/week: [a3 + b2] [b2 + c3] [c3 + d2]
// b splits Part 1/2 across Weeks 1-2; c splits across Weeks 2-3.
const path = {
  version: 1,
  graphVersion: "test",
  goalId: "goal",
  templateId: "core",
  depthPreference: "core",
  profileSnapshot: profile,
  startDate: "2026-12-07",
  estimatedEndDate: "2026-12-27",
  totalWeeks: 3,
  totalHours: 15,
  weeklyHours: 5,
  fitsTimeline: true,
  requiredWeeklyHours: 5,
  weeks: [
    { weekIndex: 0, startDate: "2026-12-07", items: [{ kind: "skill", id: "a", hours: 3 }, { kind: "skill", id: "b", hours: 2 }], skillIds: ["a", "b"], projectIds: [], hours: 5 },
    { weekIndex: 1, startDate: "2026-12-14", items: [{ kind: "skill", id: "b", hours: 2 }, { kind: "skill", id: "c", hours: 3 }], skillIds: ["b", "c"], projectIds: [], hours: 5 },
    { weekIndex: 2, startDate: "2026-12-21", items: [{ kind: "skill", id: "c", hours: 3 }, { kind: "skill", id: "d", hours: 2 }], skillIds: ["c", "d"], projectIds: [], hours: 5 },
  ],
  skillIds: ["a", "b", "c", "d"],
  projectIds: [],
  completedSkillIds: [],
  completedProjectIds: [],
  skipped: [],
  trimmed: [],
  messages: [],
};

const T1 = "2026-12-08T10:00:00.000Z";
const T2 = "2026-12-15T10:00:00.000Z";

test("part tick resolves only that part; skill completes when all parts done", () => {
  const part1 = setSkillPartDone({}, "b", 1, 2, true, T1);
  assert.equal(isPartialSkillCompletion(part1, "b"), true);
  assert.deepEqual(completedSkillParts(part1, "b"), [1]);
  assert.equal(skillPartStateOf(part1, "b", 1), "done");
  assert.equal(skillPartStateOf(part1, "b", 2), "todo");
  assert.equal(skillStateOf(part1, "b"), "todo"); // not whole-skill done
  assert.equal(skillPartState(path, part1, "b", 1), "done");
  assert.equal(skillPartState(path, part1, "b", 2), "todo");
  assert.equal(skillState(path, part1, "b"), "todo");

  const both = setSkillPartDone(part1, "b", 2, 2, true, T2);
  assert.equal(isPartialSkillCompletion(both, "b"), false);
  assert.equal(both.b.parts, undefined); // collapsed to whole done
  assert.equal(skillStateOf(both, "b"), "done");
  assert.equal(skillState(path, both, "b"), "done");

  // Part 2 first works the same way.
  const part2First = setSkillPartDone({}, "b", 2, 2, true, T1);
  assert.equal(skillPartState(path, part2First, "b", 1), "todo");
  assert.equal(skillPartState(path, part2First, "b", 2), "done");
});

test("three-part split: two ticks still partial, third completes", () => {
  let completions = setSkillPartDone({}, "c", 1, 3, true, T1);
  completions = setSkillPartDone(completions, "c", 3, 3, true, T1);
  assert.equal(isPartialSkillCompletion(completions, "c"), true);
  assert.deepEqual(completedSkillParts(completions, "c"), [1, 3]);
  completions = setSkillPartDone(completions, "c", 2, 3, true, T2);
  assert.equal(skillStateOf(completions, "c"), "done");
  assert.equal(completions.c.parts, undefined);
});

test("legacy whole done = all parts; unticking one part keeps the others", () => {
  const legacy = parseSkillCompletions(
    JSON.stringify({ b: { completedAt: T1 } }),
  );
  assert.equal(skillPartState(path, legacy, "b", 1), "done");
  assert.equal(skillPartState(path, legacy, "b", 2), "done");
  assert.equal(skillState(path, legacy, "b"), "done");

  const expanded = setSkillPartDone(legacy, "b", 1, 2, false, T2);
  assert.equal(skillPartState(path, expanded, "b", 1), "todo");
  assert.equal(skillPartState(path, expanded, "b", 2), "done");
  assert.equal(expanded.b.parts["2"], T1); // original timestamp kept

  // Undo snapshot semantics: pure functions never mutate the input.
  assert.equal(skillState(path, legacy, "b"), "done");
  // Unticking the last ticked part removes the record.
  assert.deepEqual(setSkillPartDone(expanded, "b", 2, 2, false, T2), {});
});

test("known stays whole-skill and clears parts", () => {
  const part1 = setSkillPartDone({}, "b", 1, 2, true, T1);
  const known = setSkillState(part1, "b", "known", T2);
  assert.equal(known.b.parts, undefined);
  assert.equal(skillPartState(path, known, "b", 1), "known");
  assert.equal(skillPartState(path, known, "b", 2), "known");
  assert.equal(skillState(path, known, "b"), "known");
  // Part ticks never apply on top of known.
  assert.equal(setSkillPartDone(known, "b", 1, 2, false, T2), known);
});

test("soft gate advances per occurrence, banks future parts", () => {
  const aDone = setSkillState({}, "a", "done", T1);
  // Week 1 still blocked by b Part 1.
  let gate = softGateProgress(path, aDone);
  assert.equal(gate.currentWeek, 1);
  assert.equal(gate.skillsLeftThisWeek, 1);

  // b Part 1 done -> gate moves to Week 2 (b Part 2 + c Part 1).
  const bPart1 = setSkillPartDone(aDone, "b", 1, 2, true, T1);
  gate = softGateProgress(path, bPart1);
  assert.equal(gate.currentWeek, 2);
  assert.equal(gate.skillsLeftThisWeek, 2);

  // Ticking a future part early banks it without advancing.
  const banked = setSkillPartDone(aDone, "c", 2, 2, true, T1);
  gate = softGateProgress(path, banked);
  assert.equal(gate.currentWeek, 1);
  assert.equal(gate.bankedAhead, 1);
});

test("progress credits part hours only; phase/stats wait for all parts", () => {
  const completions = setSkillPartDone(
    setSkillState({}, "a", "done", T1),
    "b", 1, 2, true, T1,
  );
  const progress = pathProgress(path, completions, {}, graph, "2026-12-07");
  assert.equal(progress.skillsDone, 1); // a only; b partial
  assert.equal(progress.hoursDone, 5); // a 3h + b Part 1 2h
  assert.equal(progress.currentWeek, 2);
  assert.deepEqual(resolvedSkillIds(path, completions), ["a"]);

  const phases = phaseProgress(path, completions, graph);
  assert.equal(phases[0].resolved, 1);
  assert.equal(phases[0].complete, false);

  const dates = dynamicWeekDates(path, completions, {}, "2026-12-07");
  assert.deepEqual(dates.map((item) => item.remainingHours), [0, 5, 5]);
  assert.equal(dates[0].resolved, true);

  const allParts = setSkillPartDone(completions, "b", 2, 2, true, T2);
  const after = pathProgress(path, allParts, {}, graph, "2026-12-07");
  assert.equal(after.skillsDone, 2);
  assert.equal(after.hoursDone, 7);
  assert.equal(phaseProgress(path, allParts, graph)[0].complete, true);
});

test("prerequisite warns until every part is done; today focus shows next part", () => {
  const bPart1 = setSkillPartDone({}, "b", 1, 2, true, T1);
  assert.deepEqual(
    incompletePrerequisites(path, bPart1, graph, "c").map((s) => s.id),
    ["b"],
  );
  const bDone = setSkillPartDone(bPart1, "b", 2, 2, true, T2);
  assert.deepEqual(incompletePrerequisites(path, bDone, graph, "c"), []);

  const focus = todayFocus(
    path,
    setSkillPartDone(setSkillState({}, "a", "done", T1), "b", 1, 2, true, T1),
    {},
    graph,
    profile,
  );
  assert.equal(focus.items[0].skill.id, "b");
  assert.equal(focus.items[0].partIndex, 2);
  assert.equal(focus.items[0].partCount, 2);
  assert.equal(focus.items[0].hours, 2); // remaining slice only
});

test("sync merge unions parts; known beats partial, whole done beats known", () => {
  const local = {
    ...emptyCoreState(),
    skillCompletions: setSkillPartDone({}, "b", 1, 2, true, T1),
  };
  const cloud = {
    ...emptyCoreState(),
    skillCompletions: setSkillPartDone({}, "b", 2, 2, true, T2),
  };
  const merged = mergeCoreState(local, cloud).state;
  assert.equal(skillStateOf(merged.skillCompletions, "b"), "done");
  assert.equal(merged.skillCompletions.b.parts, undefined);

  const knownCloud = {
    ...emptyCoreState(),
    skillCompletions: setSkillState({}, "b", "known", T2),
  };
  assert.equal(
    mergeCoreState(local, knownCloud).state.skillCompletions.b.state,
    "known",
  );

  // Export/import round-trip keeps part ticks; junk parts are dropped.
  const parsed = parseCoreState({
    profile: null,
    path: null,
    skillCompletions: {
      b: { skillId: "b", completedAt: T1, state: "done", parts: { 1: T1, 99: T1, x: T1 }, partCount: 2 },
    },
    projectCompletions: {},
    interviewPractice: {},
    updatedAt: T1,
  });
  assert.deepEqual(Object.keys(parsed.skillCompletions.b.parts), ["1"]);
  assert.equal(parsed.skillCompletions.b.partCount, 2);
});

test("weekly email focus stays on a partially done skill", () => {
  const core = {
    path: { skillIds: ["b", "c"], completedSkillIds: [] },
    skillCompletions: setSkillPartDone({}, "b", 1, 2, true, T1),
  };
  assert.equal(nextSkillIdFromCoreState(core), "b");
  const doneCore = {
    path: { skillIds: ["b", "c"], completedSkillIds: [] },
    skillCompletions: setSkillState({}, "b", "done", T1),
  };
  assert.equal(nextSkillIdFromCoreState(doneCore), "c");
});
