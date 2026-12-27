import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  parseWeeklyGoal,
  weeklyGoalSelectValue,
  weeklyTargetHours,
  weeklyTargetLabel,
  withWeeklyHours,
} = require("../node_modules/.cache/devlearn-tests/lib/weeklyTarget.js");

test("weekly target derives from profile, legacy goal only as fallback", () => {
  assert.equal(weeklyTargetHours(8, "4 hours"), 8); // profile wins over stale legacy
  assert.equal(weeklyTargetHours(null, "4 hours"), 4);
  assert.equal(weeklyTargetHours(undefined, ""), null);
  assert.equal(weeklyTargetHours(0, "junk"), null);
  assert.equal(weeklyTargetLabel(5, "4 hours"), "5 hours");
  assert.equal(weeklyTargetLabel(1), "1 hour");
  assert.equal(weeklyTargetLabel(null, ""), "Not set yet");
  assert.equal(weeklyGoalSelectValue(8, "4 hours"), "8 hours");
  assert.equal(weeklyGoalSelectValue(null, null), "");
  assert.equal(parseWeeklyGoal("5 hrs/week"), 5);
  assert.equal(parseWeeklyGoal(""), null);
});

test("withWeeklyHours updates profile copy without mutating the original", () => {
  const profile = { weeklyHours: 4, updatedAt: "2026-12-01T00:00:00.000Z" };
  const next = withWeeklyHours(profile, 8, "2026-12-27T00:00:00.000Z");
  assert.equal(next.weeklyHours, 8);
  assert.equal(next.updatedAt, "2026-12-27T00:00:00.000Z");
  assert.equal(profile.weeklyHours, 4);
  assert.equal(withWeeklyHours(null, 8, "2026-12-27T00:00:00.000Z"), null);
  assert.equal(withWeeklyHours(profile, 0, "2026-12-27T00:00:00.000Z"), null);
});

test("weekly session split sums exactly to the goal and uses study days", () => {
  const { weeklySessionSplit, formatSessionMinutes } =
    require("../node_modules/.cache/devlearn-tests/lib/weeklyTarget.js");
  const audit = weeklySessionSplit(8, [2, 4, 6]);
  assert.deepEqual(audit.map((s) => s.label), ["Tuesday", "Thursday", "Saturday"]);
  assert.equal(audit.reduce((sum, s) => sum + s.minutes, 0), 480);
  assert.equal(formatSessionMinutes(audit[0].minutes), "2h 40m");
  const flexible = weeklySessionSplit(8);
  assert.equal(flexible.length, 3);
  assert.equal(flexible.reduce((sum, s) => sum + s.minutes, 0), 480);
  assert.deepEqual(weeklySessionSplit(null, [1]), []);
  assert.equal(formatSessionMinutes(45), "45m");
  assert.equal(formatSessionMinutes(120), "2h");
});
