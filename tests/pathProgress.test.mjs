import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  activityDates,
  matchesSkillFilter,
  skillState,
  pathProgress,
  scheduleStatus,
  todayFocus,
  weekStartOf,
  weeklyStreak,
} = require("../node_modules/.cache/devlearn-tests/lib/pathProgress.js");
const { parseSkillCompletions, setSkillState, skillStateOf, toggleSkillCompletion } =
  require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");

const skill = (id, phase, hours, resources = []) => ({
  id,
  title: `Skill ${id}`,
  domain: "test",
  phase,
  difficulty: 1,
  estimatedHours: hours,
  prerequisites: [],
  goalTags: ["goal"],
  core: true,
  resources: resources.length
    ? resources
    : [{ title: `${id} video`, url: `https://example.com/${id}`, kind: "video", free: true, hours: 2, level: "basics" }],
});

const graph = {
  version: "test",
  phases: [
    { id: "foundations", title: "Foundations", domain: "test" },
    { id: "build", title: "Build", domain: "test" },
  ],
  skills: [
    skill("a", "foundations", 3),
    skill("b", "foundations", 4),
    skill("c", "build", 6),
    skill("d", "build", 2),
  ],
  projects: [
    { id: "p1", title: "Project One", domain: "test", afterPhase: "foundations", estimatedHours: 5, goalTags: ["goal"], core: true, scope: "Build it" },
  ],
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

const path = {
  version: 1,
  graphVersion: "test",
  goalId: "goal",
  templateId: "core",
  depthPreference: "core",
  profileSnapshot: profile,
  startDate: "2026-12-07", // Monday
  estimatedEndDate: "2027-01-03",
  totalWeeks: 4,
  totalHours: 20,
  weeklyHours: 5,
  fitsTimeline: true,
  requiredWeeklyHours: 5,
  weeks: [
    { weekIndex: 0, startDate: "2026-12-07", items: [{ kind: "skill", id: "a", hours: 3 }, { kind: "skill", id: "b", hours: 2 }], skillIds: ["a", "b"], projectIds: [], hours: 5 },
    { weekIndex: 1, startDate: "2026-12-14", items: [{ kind: "skill", id: "b", hours: 2 }, { kind: "skill", id: "c", hours: 3 }], skillIds: ["b", "c"], projectIds: [], hours: 5 },
    { weekIndex: 2, startDate: "2026-12-21", items: [{ kind: "skill", id: "c", hours: 3 }, { kind: "project", id: "p1", hours: 2 }], skillIds: ["c"], projectIds: ["p1"], hours: 5 },
    { weekIndex: 3, startDate: "2026-12-28", items: [{ kind: "project", id: "p1", hours: 3 }, { kind: "skill", id: "d", hours: 2 }], skillIds: ["d"], projectIds: ["p1"], hours: 5 },
  ],
  skillIds: ["a", "b", "c", "d"],
  projectIds: ["p1"],
  completedSkillIds: [],
  completedProjectIds: [],
  skipped: [],
  trimmed: [],
  messages: [],
};

const done = (id, at) => ({ [id]: { skillId: id, completedAt: at } });

test("skill completion storage parses, rejects junk, toggles purely", () => {
  const parsed = parseSkillCompletions(
    JSON.stringify({ a: { completedAt: "2026-12-08T10:00:00.000Z" }, bad: 42, empty: { completedAt: "" } }),
  );
  assert.deepEqual(Object.keys(parsed), ["a"]);
  assert.deepEqual(parseSkillCompletions("nope"), {});
  assert.deepEqual(parseSkillCompletions(null), {});
  const added = toggleSkillCompletion(parsed, "b", "2026-12-09T10:00:00.000Z");
  assert.equal(added.b.completedAt, "2026-12-09T10:00:00.000Z");
  assert.equal(parsed.b, undefined); // original untouched
  const removed = toggleSkillCompletion(added, "a", "2026-12-10T10:00:00.000Z");
  assert.equal(removed.a, undefined);
});

test("today focus gathers next incomplete skills to about one week, capped at three", () => {
  const focus = todayFocus(path, {}, {}, graph, profile);
  assert.deepEqual(focus.items.map((item) => item.skill.id), ["a", "b"]);
  assert.equal(focus.focusHours, 7); // a 3h + b 4h across its slices
  assert.equal(focus.items[0].resource.title, "a video");
  assert.equal(focus.items[0].resourceLevelLabel, "Basics");
  assert.equal(focus.items[0].speedTip, "1x, code along");
  // Completing a moves focus forward even though b spans weeks 1-2.
  const next = todayFocus(path, done("a", "2026-12-08T10:00:00.000Z"), {}, graph, profile);
  assert.deepEqual(next.items.map((item) => item.skill.id), ["b", "c"]);
  // A started project is surfaced as in progress.
  const started = todayFocus(path, {}, {
    p1: { projectId: "p1", checkedItems: ["Runs"], evidenceUrl: "", notes: "", selfValidated: false, completedAt: "" },
  }, graph, profile);
  assert.equal(started.projectId, "p1");
  assert.equal(started.projectStarted, true);
});

test("progress counts skills+projects, hours, week and phase", () => {
  const progress = pathProgress(
    path,
    done("a", "2026-12-08T10:00:00.000Z"),
    {},
    graph,
    "2026-12-16",
  );
  assert.equal(progress.skillsDone, 1);
  assert.equal(progress.skillsTotal, 4);
  assert.equal(progress.projectsDone, 0);
  assert.equal(progress.percent, 20);
  assert.equal(progress.hoursDone, 3);
  assert.equal(progress.hoursTotal, 20);
  assert.equal(progress.currentWeek, 2);
  assert.equal(progress.currentPhaseId, "foundations");
  assert.equal(progress.allDone, false);
});

test("progress stays honest after a re-plan pins completed work", () => {
  const replanned = {
    ...path,
    skillIds: ["b", "c", "d"],
    completedSkillIds: ["a"],
    totalHours: 17,
    weeks: path.weeks.slice(1),
    totalWeeks: 3,
    startDate: "2026-12-14",
  };
  const progress = pathProgress(replanned, done("a", "2026-12-08T10:00:00.000Z"), {}, graph, "2026-12-16");
  assert.equal(progress.skillsDone, 1);
  assert.equal(progress.skillsTotal, 4);
  assert.equal(progress.hoursDone, 3);
  assert.equal(progress.hoursTotal, 20);
});

test("weekly streak is forgiving: current quiet week does not break it", () => {
  // Mondays: 2026-12-07, 14, 21 are activity weeks; today is Wed 2026-12-30
  // (week of Mon 28th, nothing done yet) — streak still counts 3.
  const dates = ["2026-12-08T10:00:00.000Z", "2026-12-15T10:00:00.000Z", "2026-12-22T10:00:00.000Z"];
  assert.equal(weeklyStreak(dates, "2026-12-30"), 3);
  assert.equal(weeklyStreak([...dates, "2026-12-29T10:00:00.000Z"], "2026-12-30"), 4);
  // A fully missed week does break it.
  assert.equal(weeklyStreak(["2026-12-08T10:00:00.000Z"], "2026-12-30"), 0);
  assert.equal(weeklyStreak([], "2026-12-30"), 0);
  assert.equal(weekStartOf("2026-12-30"), "2026-12-28");
  assert.deepEqual(
    activityDates(done("a", "2026-12-08T10:00:00.000Z"), {
      p1: { projectId: "p1", checkedItems: [], evidenceUrl: "", notes: "", selfValidated: false, completedAt: "2026-12-20T10:00:00.000Z" },
    }),
    ["2026-12-08T10:00:00.000Z", "2026-12-20T10:00:00.000Z"],
  );
});

test("behind-schedule needs >1 week shortfall after week 2, never in week 1", () => {
  const none = pathProgress(path, {}, {}, graph, "2026-12-09");
  assert.equal(scheduleStatus(path, none, "2026-12-09").behind, false);
  // Week 3 (2026-12-23): expected 15h, done 3h -> 12h short, >1 week behind.
  const some = pathProgress(path, done("a", "2026-12-08T10:00:00.000Z"), {}, graph, "2026-12-23");
  const status = scheduleStatus(path, some, "2026-12-23");
  assert.equal(status.behind, true);
  assert.equal(status.elapsedWeeks, 3);
  assert.equal(status.weeksBehind, 3);
  // One quiet week is fine: week 3 with 13h done is within a week of plan.
  const onTrack = pathProgress(
    path,
    { ...done("a", "2026-12-08T10:00:00.000Z"), ...done("b", "2026-12-15T10:00:00.000Z"), ...done("c", "2026-12-16T10:00:00.000Z") },
    {},
    graph,
    "2026-12-23",
  );
  assert.equal(scheduleStatus(path, onTrack, "2026-12-23").behind, false);
});

const known = (id, at) => ({ [id]: { skillId: id, completedAt: at, state: "known" } });

test("skill states: todo/done/known transitions, undo, back-compat parsing", () => {
  // Records written before the state field existed parse as done.
  const legacy = parseSkillCompletions(JSON.stringify({ a: { completedAt: "2026-12-08T10:00:00.000Z" } }));
  assert.equal(skillStateOf(legacy, "a"), "done");
  assert.equal(skillStateOf(legacy, "b"), "todo");
  // Invalid state values are rejected, not guessed.
  assert.deepEqual(
    parseSkillCompletions(JSON.stringify({ a: { completedAt: "2026-12-08T10:00:00.000Z", state: "skipped" } })),
    {},
  );
  const skipped = setSkillState({}, "a", "known", "2026-12-09T10:00:00.000Z");
  assert.equal(skillStateOf(skipped, "a"), "known");
  const learned = setSkillState(skipped, "a", "done", "2026-12-10T10:00:00.000Z");
  assert.equal(skillStateOf(learned, "a"), "done");
  const back = setSkillState(learned, "a", "todo", "2026-12-11T10:00:00.000Z");
  assert.deepEqual(back, {}); // learn it anyway / undo removes the record
  assert.equal(skillStateOf(skipped, "a"), "known"); // pure: original untouched
});

test("known counts toward progress and hours, distinguished from done", () => {
  const progress = pathProgress(
    path,
    { ...done("a", "2026-12-08T10:00:00.000Z"), ...known("b", "2026-12-09T10:00:00.000Z") },
    {},
    graph,
    "2026-12-16",
  );
  assert.equal(progress.skillsDone, 1);
  assert.equal(progress.skillsKnown, 1);
  assert.equal(progress.percent, 40); // (1 done + 1 known) / 5 items
  assert.equal(progress.hoursDone, 7); // a 3h + b 4h
  assert.equal(progress.currentPhaseId, "build"); // focus moved past known b
});

test("today focus excludes known skills and moves to the next", () => {
  const focus = todayFocus(path, known("a", "2026-12-08T10:00:00.000Z"), {}, graph, profile);
  assert.deepEqual(focus.items.map((item) => item.skill.id), ["b", "c"]);
});

test("known does not feed the streak; done does", () => {
  assert.deepEqual(activityDates(known("a", "2026-12-08T10:00:00.000Z"), {}), []);
  assert.deepEqual(
    activityDates(done("a", "2026-12-08T10:00:00.000Z"), {}),
    ["2026-12-08T10:00:00.000Z"],
  );
});

test("skill filter matches states for revisit views", () => {
  assert.equal(matchesSkillFilter("known", "known"), true);
  assert.equal(matchesSkillFilter("known", "remaining"), false);
  assert.equal(matchesSkillFilter("todo", "remaining"), true);
  assert.equal(matchesSkillFilter("done", "all"), true);
  assert.equal(skillState(path, known("a", "2026-12-08T10:00:00.000Z"), "a"), "known");
  // Pinned by a re-plan with no record = legacy done; known record wins.
  const replanned = { ...path, completedSkillIds: ["a", "b"] };
  assert.equal(skillState(replanned, {}, "a"), "done");
  assert.equal(skillState(replanned, known("b", "2026-12-08T10:00:00.000Z"), "b"), "known");
});
