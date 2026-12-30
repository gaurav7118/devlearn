import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { buildSamplePlan, sampleProfile } =
  require("../node_modules/.cache/devlearn-tests/lib/samplePlan.js");
const { deriveGuidedSession, isFreshPlan, resourceDeepLink, sessionMinutes } =
  require("../node_modules/.cache/devlearn-tests/lib/firstSession.js");
const { buildCalendarIcs, nextSession, parseReminderPreference, CALENDAR_WEEKS } =
  require("../node_modules/.cache/devlearn-tests/lib/returnLoop.js");
const { emptyAnswers, isStepComplete, relevantRatingKeys, stepMissingHint } =
  require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");

test("sample plan is engine-generated for the locked persona, honest numbers", () => {
  const sample = buildSamplePlan(SKILL_GRAPH, "2026-12-27T00:00:00.000Z");
  assert.equal(sample.profile.experienceBand, "5+");
  assert.equal(sample.profile.currentRole, "backend");
  assert.equal(sample.profile.weeklyHours, 5);
  assert.deepEqual(sample.profile.studyDays, [1, 3, 6]);
  // Weeks = ceil(hours / pace), no week over pace, Week 1 on a study day.
  assert.equal(sample.path.totalWeeks, Math.ceil(sample.path.totalHours / 5));
  assert.ok(sample.firstWeeks.every((week) => week.hours <= 5));
  assert.equal(sample.firstWeeks[0].startDate, "2026-12-28"); // Monday
  assert.ok(sample.path.skipped.length > 0);
  assert.ok(sample.whyLines.length > 0);
  assert.ok(sample.phaseTitles.length >= 3);
  // Deterministic: same inputs, same route.
  const again = buildSamplePlan(SKILL_GRAPH, "2026-12-27T00:00:00.000Z");
  assert.deepEqual(again.path.skillIds, sample.path.skillIds);
  assert.equal(sampleProfile("2026-12-27T00:00:00.000Z").goal, "ai-engineer-job");
});

test("guided session: ~45 min, checklist, task, done-when, deep link", () => {
  assert.equal(sessionMinutes(5, [1, 3, 6]), 60); // 100m budget capped
  assert.equal(sessionMinutes(3, [1, 3, 5, 6]), 45);
  assert.equal(sessionMinutes(1, [1, 2, 3, 4, 5, 6, 0]), 30); // floor
  const skill = SKILL_GRAPH.skills.find((item) => item.id === "testing-python");
  const session = deriveGuidedSession({
    skill,
    resource: skill.resources[0],
    weeklyHours: 3,
    studyDays: [1, 3, 5, 6],
  });
  assert.equal(session.minutes, 45);
  assert.ok(session.checklist.length >= 4);
  assert.match(session.task, /Reproduce the smallest example/);
  assert.ok(session.doneWhen.length >= 3);
  assert.match(session.resourceGuide, /Watch the first/);
  const deep = resourceDeepLink({
    title: "Git Tutorial — skip opening skit, start 00:05:35",
    url: "https://www.youtube.com/watch?v=abc",
    kind: "video",
    free: true,
  });
  assert.equal(deep, "https://www.youtube.com/watch?v=abc&t=335s");
  assert.equal(isFreshPlan(0, 0), true);
  assert.equal(isFreshPlan(1, 0), false);
});

test("next session lands on a chosen study day; calendar ICS is well-formed", () => {
  // Sunday 2026-12-27, Mon/Wed/Sat learner -> Monday.
  const next = nextSession("2026-12-27", 5, [1, 3, 6]);
  assert.equal(next.date, "2026-12-28");
  assert.equal(next.dayName, "Monday");
  assert.equal(next.isToday, false);
  assert.equal(nextSession("2026-12-28", 5, [1, 3, 6]).isToday, true);
  assert.equal(nextSession("2026-12-27", 5, []).usingDefaultDays, true);

  const ics = buildCalendarIcs({
    todayIso: "2026-12-27",
    weeklyHours: 6,
    studyDays: [1, 3, 6],
    focusTitle: "Testing with pytest & debugging",
    nowUtc: "2026-12-27T12:00:00.000Z",
  });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  const events = ics.match(/BEGIN:VEVENT/g) ?? [];
  assert.equal(events.length, CALENDAR_WEEKS * 3);
  assert.match(ics, /DTSTART:20261228T190000/);
  assert.match(ics, /DTEND:20261228T210000/); // 6h / 3 days = 2h
  assert.match(ics, /SUMMARY:DevLearner session — Testing with pytest & debugging/);
  assert.ok(!ics.includes("\n") || ics.split("\r\n").every((line) => !line.includes("\n")));
});

test("reminder preference parses defensively", () => {
  assert.deepEqual(parseReminderPreference(null), { weeklyEmailNudge: false, updatedAt: "" });
  assert.deepEqual(parseReminderPreference("not json"), { weeklyEmailNudge: false, updatedAt: "" });
  assert.equal(
    parseReminderPreference(JSON.stringify({ weeklyEmailNudge: true, updatedAt: "2026-12-27" })).weeklyEmailNudge,
    true,
  );
});

test("onboarding: no silent defaults, ML visible, hints explain Continue", () => {
  const empty = emptyAnswers();
  assert.equal(empty.timelineMonths, 0);
  assert.equal(empty.weeklyHours, 0);
  assert.equal(isStepComplete(empty, 4), false);
  assert.match(stepMissingHint(empty, 0), /Choose one goal/);
  assert.match(stepMissingHint(empty, 1), /both answers/);
  assert.match(stepMissingHint({ ...empty, experienceBand: "5+" }, 1), /current role/);
  assert.match(stepMissingHint({ ...empty, timelineMonths: 6 }, 4), /weekly hours \(1–20\)/);
  assert.equal(stepMissingHint({ ...empty, timelineMonths: 6, weeklyHours: 6 }, 4), "");
  // ML basics always asked; new stack signals map to rating areas.
  const frontend = { ...empty, experienceBand: "2-5", currentRole: "frontend", stack: ["react"] };
  assert.deepEqual(relevantRatingKeys(frontend), ["ml-basics"]);
  const dotnet = { ...empty, experienceBand: "5+", currentRole: "backend", stack: ["csharp", "dotnet", "git", "linux"] };
  assert.ok(relevantRatingKeys(dotnet).includes("apis"));
  assert.ok(relevantRatingKeys(dotnet).includes("ml-basics"));
});
