import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  activityDates,
  dynamicTimeline,
  dynamicWeekDates,
  matchesSkillFilter,
  skillState,
  pathProgress,
  phaseProgress,
  scheduleStatus,
  softGateProgress,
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
  // Never more than one week's budget as "now": a (3h) alone, because
  // adding b (4h) would present 7h at a 5h/week pace.
  assert.deepEqual(focus.items.map((item) => item.skill.id), ["a"]);
  assert.equal(focus.focusHours, 3);
  assert.equal(focus.items[0].resource.title, "a video");
  assert.equal(focus.items[0].resourceLevelLabel, "Basics");
  assert.equal(focus.items[0].speedTip, "1x, code along");
  // Completing a moves focus forward; b alone fills most of the week,
  // so c is not added just to overshoot the pace.
  const next = todayFocus(path, done("a", "2026-12-08T10:00:00.000Z"), {}, graph, profile);
  assert.deepEqual(next.items.map((item) => item.skill.id), ["b"]);
  // A started project is surfaced as in progress.
  const started = todayFocus(path, {}, {
    p1: { projectId: "p1", checkedItems: ["Runs"], evidenceUrl: "", notes: "", selfValidated: false, completedAt: "" },
  }, graph, profile);
  assert.equal(started.projectId, "p1");
  assert.equal(started.projectStarted, true);
});

test("today focus carries ordered alternatives for the More options expandable", () => {
  const multi = {
    ...graph,
    skills: graph.skills.map((item) =>
      item.id === "a"
        ? {
            ...item,
            resources: [
              { title: "deep article", url: "https://example.com/deep", kind: "article", free: true, level: "deep" },
              { title: "core video", url: "https://example.com/core", kind: "video", free: true, hours: 3, level: "core", publishedYear: 2025 },
              { title: "basics docs", url: "https://example.com/basics", kind: "docs", free: true, level: "basics" },
            ],
          }
        : item,
    ),
  };
  const focus = todayFocus({ ...path, weeklyHours: 8 }, {}, {}, multi, profile);
  // Student: basics first as primary, then core, then deep — same order
  // Roadmap shows; alternatives exclude the primary.
  assert.equal(focus.items[0].resource.title, "basics docs");
  assert.deepEqual(
    focus.items[0].alternatives.map((alt) => alt.resource.title),
    ["core video", "deep article"],
  );
  assert.equal(focus.items[0].alternatives[0].recommended, false);
  assert.equal(focus.items[0].alternatives[1].levelLabel, "Deep");
  // Single-resource skills have no expandable to show.
  assert.deepEqual(focus.items[1].alternatives, []);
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
  // Soft gate: a done but b (split Week 1-2) unfinished, so still
  // Week 1 on 16 Dec — calendar passing never advances the week.
  assert.equal(progress.currentWeek, 1);
  assert.equal(progress.skillsLeftThisWeek, 1);
  assert.equal(progress.bankedAhead, 0);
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
  assert.deepEqual(focus.items.map((item) => item.skill.id), ["b"]);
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

test("dynamic timeline: remaining hours/weeks/finish readjust with progress", () => {
  const start = pathProgress(path, {}, {}, graph, "2026-12-07");
  const initial = dynamicTimeline(path, start, "2026-12-07");
  assert.equal(initial.remainingHours, 20);
  assert.equal(initial.remainingWeeks, 4);
  assert.equal(initial.projectedFinishDate, "2027-01-03");
  assert.equal(initial.plannedFinishDate, "2027-01-03");
  assert.equal(initial.pace, "on-track");
  assert.equal(initial.effectiveWeek, 1);

  // Skipping known skills on day one immediately shrinks the total time.
  const skipped = pathProgress(
    path,
    { ...known("a", "2026-12-07T10:00:00.000Z"), ...known("b", "2026-12-07T10:05:00.000Z") },
    {},
    graph,
    "2026-12-07",
  );
  const faster = dynamicTimeline(path, skipped, "2026-12-07");
  assert.equal(faster.remainingHours, 13);
  assert.equal(faster.remainingWeeks, 3);
  assert.equal(faster.projectedFinishDate, "2026-12-27");
  assert.equal(faster.paceWeeks, 1); // finish pulled exactly one week earlier
  assert.equal(faster.pace, "ahead");
  assert.equal(faster.effectiveWeek, 2);

  // No progress for two weeks: finish slides later, pace reads behind.
  const idle = dynamicTimeline(path, start, "2026-12-21");
  assert.equal(idle.remainingWeeks, 4);
  assert.equal(idle.projectedFinishDate, "2027-01-17");
  assert.equal(idle.paceWeeks, -2);
  assert.equal(idle.pace, "behind");
});

test("dynamic timeline respects study days for the finish date", () => {
  const skipped = pathProgress(
    path,
    { ...known("a", "2026-12-07T10:00:00.000Z"), ...known("b", "2026-12-07T10:05:00.000Z") },
    {},
    graph,
    "2026-12-07",
  );
  // 13h left, 5h/week over Mon/Wed/Fri = 8 sessions from Mon 7 Dec -> Wed 23 Dec.
  const timeline = dynamicTimeline(path, skipped, "2026-12-07", [1, 3, 5]);
  assert.equal(timeline.remainingWeeks, 3);
  assert.equal(timeline.projectedFinishDate, "2026-12-23");
  // Invalid/duplicate study days are ignored, not trusted.
  assert.equal(dynamicTimeline(path, skipped, "2026-12-07", [9, "x"]).projectedFinishDate, "2026-12-27");
});

test("dynamic week dates use calendar weeks and pull remaining forward", () => {
  const completions = {
    ...known("a", "2026-12-07T10:00:00.000Z"),
    ...known("b", "2026-12-07T10:05:00.000Z"),
  };
  const dates = dynamicWeekDates(path, completions, {}, "2026-12-07");
  // Calendar weeks at 5h/week: [a3+b2] [b2+c3] [c3+p2] [p3+d2].
  assert.deepEqual(dates.map((item) => item.weekIndex), [0, 1, 2, 3]);
  assert.deepEqual(dates[0], { weekIndex: 0, startDate: "2026-12-07", remainingHours: 0, resolved: true });
  assert.deepEqual(dates.map((item) => item.remainingHours), [0, 3, 5, 5]);
  // Remaining total unchanged: 3 + 5 + 5 = 13h, matching dynamicTimeline.
  assert.equal(dates.reduce((sum, item) => sum + item.remainingHours, 0), 13);
  assert.equal(dates[1].startDate, "2026-12-07"); // just-started plan keeps start date
  assert.equal(dates[3].startDate, "2026-12-14");
  // Behind schedule: remaining weeks re-date from today instead of the past.
  const behind = dynamicWeekDates(path, {}, {}, "2026-12-21");
  assert.deepEqual(behind.map((item) => item.startDate), [
    "2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11",
  ]);
  assert.ok(behind.every((item) => item.remainingHours <= 5));
});

test("audit regression: mark done never moves finish later, undo restores, pace change keeps Week 1", () => {
  const start = pathProgress(path, {}, {}, graph, "2026-12-07");
  const initial = dynamicTimeline(path, start, "2026-12-07");
  const doneProgress = pathProgress(path, done("a", "2026-12-07T10:00:00.000Z"), {}, graph, "2026-12-07");
  const afterDone = dynamicTimeline(path, doneProgress, "2026-12-07");
  assert.ok(afterDone.projectedFinishDate <= initial.projectedFinishDate);
  assert.notEqual(afterDone.pace, "behind");
  // Undo = same completions as initial, so every date restores exactly.
  const undone = dynamicTimeline(path, pathProgress(path, {}, {}, graph, "2026-12-07"), "2026-12-07");
  assert.deepEqual(undone, initial);
  // Pace change with nothing done: weeks/finish update, week stays 1.
  const fasterPath = { ...path, weeklyHours: 6 };
  const fasterProgress = pathProgress(fasterPath, {}, {}, graph, "2026-12-07");
  const faster = dynamicTimeline(fasterPath, fasterProgress, "2026-12-07");
  assert.equal(faster.effectiveWeek, 1);
  assert.equal(faster.remainingWeeks, 4); // ceil(20/6)
  assert.equal(faster.projectedFinishDate, faster.plannedFinishDate);
});

test("incomplete prerequisites: only in-path todo prerequisites warn, in path order", () => {
  const { incompletePrerequisites } =
    require("../node_modules/.cache/devlearn-tests/lib/pathProgress.js");
  const g = {
    ...graph,
    skills: [
      skill("a", "foundations", 3),
      { ...skill("b", "foundations", 4), prerequisites: ["a", "outside"] },
      { ...skill("c", "build", 6), prerequisites: ["b", "a"] },
    ],
  };
  const p = { ...path, skillIds: ["a", "b", "c"], completedSkillIds: [] };
  // c builds on b and a, both todo -> both, ordered by path position.
  assert.deepEqual(
    incompletePrerequisites(p, {}, g, "c").map((s) => s.id),
    ["a", "b"],
  );
  // a done, b known -> no warning. "outside" is not in path -> never warns.
  const completions = {
    a: { skillId: "a", completedAt: "2026-12-08T00:00:00Z", state: "done" },
    b: { skillId: "b", completedAt: "2026-12-08T00:00:00Z", state: "known" },
  };
  assert.deepEqual(incompletePrerequisites(p, completions, g, "c"), []);
  assert.deepEqual(incompletePrerequisites(p, {}, g, "b").map((s) => s.id), ["a"]);
  assert.deepEqual(incompletePrerequisites(p, {}, g, "missing"), []);
});

test("prerequisite note + undo copy: upfront heads-up, immediate action", () => {
  const { prerequisiteBadgeText, prerequisiteNoteText, skillUndoMessage } =
    require("../node_modules/.cache/devlearn-tests/lib/pathProgress.js");
  assert.equal(prerequisiteNoteText([]), "");
  assert.equal(
    prerequisiteNoteText(["Prompt design fundamentals"]),
    "Needs Prompt design fundamentals first — not done yet.",
  );
  assert.equal(
    prerequisiteNoteText(["A", "B"]),
    "Needs A and B first — not done yet.",
  );
  assert.equal(skillUndoMessage("NumPy", "done"), "Marked done · NumPy");
  assert.equal(skillUndoMessage("NumPy", "known"), "Marked as known · NumPy");
  // Collapsed-row badge: visible before the checkbox tap; empty (hidden)
  // once prerequisites are done/known.
  assert.equal(prerequisiteBadgeText([]), "");
  assert.equal(
    prerequisiteBadgeText(["Prompt design fundamentals"]),
    "Builds on Prompt design fundamentals",
  );
  assert.equal(prerequisiteBadgeText(["A", "B"]), "Builds on A +1 more");
  assert.equal(prerequisiteBadgeText(["A", "B", "C"]), "Builds on A +2 more");
  // Ticking anyway: warning toast variant for both Done and Known.
  assert.equal(
    skillUndoMessage("Structured outputs", "done", ["Prompt design fundamentals"]),
    "Marked done — heads up, it builds on Prompt design fundamentals.",
  );
  assert.equal(
    skillUndoMessage("Structured outputs", "known", ["Prompt design fundamentals", "B"]),
    "Marked as known — heads up, it builds on Prompt design fundamentals +1 more.",
  );
  assert.equal(skillUndoMessage("NumPy", "done", []), "Marked done · NumPy");
});

test("phase progress is live: done/known/total, percent, complete, current", () => {
  const none = phaseProgress(path, {}, graph);
  assert.deepEqual(none.map((p) => [p.phaseId, p.resolved, p.total, p.percent, p.complete, p.current]), [
    ["foundations", 0, 2, 0, false, true],
    ["build", 0, 2, 0, false, false],
  ]);
  const mixed = phaseProgress(path, {
    a: { skillId: "a", completedAt: "2026-12-08T10:00:00.000Z" },
    b: { skillId: "b", completedAt: "2026-12-08T10:00:00.000Z", state: "known" },
    c: { skillId: "c", completedAt: "2026-12-09T10:00:00.000Z" },
  }, graph);
  assert.deepEqual(mixed.map((p) => [p.done, p.known, p.resolved, p.percent, p.complete, p.current]), [
    [1, 1, 2, 100, true, false],
    [1, 0, 1, 50, false, true],
  ]);
  const all = phaseProgress(path, {
    a: { skillId: "a", completedAt: "2026-12-08T10:00:00.000Z" },
    b: { skillId: "b", completedAt: "2026-12-08T10:00:00.000Z" },
    c: { skillId: "c", completedAt: "2026-12-08T10:00:00.000Z" },
    d: { skillId: "d", completedAt: "2026-12-08T10:00:00.000Z" },
  }, graph);
  assert.ok(all.every((p) => p.complete && !p.current && p.percent === 100));
  // Pinned completed skills from a re-plan still count in their phase.
  const pinned = phaseProgress({ ...path, skillIds: ["c", "d"], completedSkillIds: ["a", "b"] }, {}, graph);
  assert.deepEqual(pinned.map((p) => [p.phaseId, p.resolved, p.total, p.complete, p.current]), [
    ["foundations", 2, 2, true, false],
    ["build", 0, 2, false, true],
  ]);
});

test("soft gate: random future done banks ahead, does not advance", () => {
  // d is Week 4; finishing it first leaves current week at 1.
  const gate = softGateProgress(path, done("d", "2026-12-07T10:00:00.000Z"));
  assert.equal(gate.currentWeek, 1);
  assert.equal(gate.skillsLeftThisWeek, 2); // a + b (b split, counted once)
  assert.equal(gate.bankedAhead, 1);
  const progress = pathProgress(path, done("d", "2026-12-07T10:00:00.000Z"), {}, graph, "2026-12-07");
  assert.equal(dynamicTimeline(path, progress, "2026-12-07").effectiveWeek, 1);
});

test("soft gate: advance skips fully-banked weeks, known counts complete", () => {
  // c+d done ahead; a done, b known -> Week 1 resolves, Week 2 (b,c)
  // and Week 3 (c) fully banked, land on Week 4 with d done... d is
  // resolved too, so every skill resolved.
  const all = {
    ...done("a", "2026-12-07T10:00:00.000Z"),
    ...known("b", "2026-12-07T10:05:00.000Z"),
    ...done("c", "2026-12-07T10:10:00.000Z"),
    ...done("d", "2026-12-07T10:15:00.000Z"),
  };
  const gate = softGateProgress(path, all);
  assert.equal(gate.allSkillsResolved, true);
  assert.equal(gate.skillsLeftThisWeek, 0);
  assert.equal(gate.bankedAhead, 0);
  // Without d: advance from Week 1 straight to Week 4 (2 and 3 banked).
  const { d: _d, ...withoutD } = all;
  const gate2 = softGateProgress(path, withoutD);
  assert.equal(gate2.currentWeek, 4);
  assert.equal(gate2.skillsLeftThisWeek, 1);
  assert.equal(gate2.bankedAhead, 0);
});

test("soft gate: calendar passing alone never advances", () => {
  const early = pathProgress(path, {}, {}, graph, "2026-12-07");
  const late = pathProgress(path, {}, {}, graph, "2027-03-01");
  assert.equal(early.currentWeek, 1);
  assert.equal(late.currentWeek, 1);
  assert.equal(dynamicTimeline(path, late, "2027-03-01").effectiveWeek, 1);
});
