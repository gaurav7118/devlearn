import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  answersFromProfile,
  buildProfile,
  emptyAnswers,
  isOnboardingComplete,
  isStepComplete,
  parseGeneratedPath,
  parseLearnerProfile,
  parseOnboardingAnswers,
} = require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");
const { generatePath } = require("../node_modules/.cache/devlearn-tests/lib/pathEngine.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");

const completeAnswers = () => ({
  ...emptyAnswers(),
  step: 5,
  goal: "ai-engineer-job",
  experienceBand: "2-5",
  currentRole: "backend",
  stack: ["java", "spring"],
  ratings: { python: "basic", apis: "strong", databases: "comfortable", cloud: "basic", "ml-basics": "none" },
  timelineMonths: 6,
  weeklyHours: 8,
  studyDays: [1, 3, 6],
  depthPreference: "core",
  learningStyle: "projects",
});

test("onboarding answers round-trip through autosave JSON", () => {
  const answers = completeAnswers();
  assert.deepEqual(parseOnboardingAnswers(JSON.stringify(answers)), answers);
});

test("malformed autosave is rejected, partial autosave is sanitised", () => {
  assert.equal(parseOnboardingAnswers(null), null);
  assert.equal(parseOnboardingAnswers("not json"), null);
  assert.equal(parseOnboardingAnswers("[1,2]"), null);
  const parsed = parseOnboardingAnswers(
    JSON.stringify({ step: 99, goal: 42, ratings: { python: "guru", apis: "strong" }, studyDays: [1, 1, 9, "x"], weeklyHours: 500 }),
  );
  assert.equal(parsed.step, 6);
  assert.equal(parsed.goal, "");
  assert.deepEqual(parsed.ratings, { apis: "strong" });
  assert.deepEqual(parsed.studyDays, [1]);
  assert.equal(parsed.weeklyHours, 5);
});

test("step completeness gates each question", () => {
  const answers = emptyAnswers();
  assert.equal(isStepComplete(answers, 0), false);
  assert.equal(isStepComplete(answers, 2), true); // stack may be empty
  assert.equal(isOnboardingComplete(answers), false);
  assert.equal(isOnboardingComplete(completeAnswers()), true);
  const missingRating = completeAnswers();
  delete missingRating.ratings.cloud;
  assert.equal(isStepComplete(missingRating, 3), false);
});

test("buildProfile produces an engine-ready, free-only profile", () => {
  const profile = buildProfile(completeAnswers(), "2026-12-25T00:00:00.000Z");
  assert.equal(profile.version, 1);
  assert.equal(profile.freeOnly, true);
  assert.equal(profile.depthPreference, "core");
  assert.deepEqual(profile.studyDays, [1, 3, 6]);
  const path = generatePath(profile, SKILL_GRAPH, { startDate: "2026-12-28" });
  assert.ok(path.skillIds.length > 0);
  assert.throws(() => buildProfile(emptyAnswers(), "2026-12-25T00:00:00.000Z"));
});

test("saved profile and path round-trip; malformed payloads rejected", () => {
  const profile = buildProfile(completeAnswers(), "2026-12-25T00:00:00.000Z");
  assert.deepEqual(parseLearnerProfile(JSON.stringify(profile)), profile);
  assert.equal(parseLearnerProfile(JSON.stringify({ ...profile, version: 2 })), null);
  assert.equal(parseLearnerProfile(JSON.stringify({ ...profile, goal: "" })), null);
  const path = generatePath(profile, SKILL_GRAPH, { startDate: "2026-12-28" });
  const parsedPath = parseGeneratedPath(JSON.stringify(path));
  assert.equal(parsedPath.totalWeeks, path.totalWeeks);
  assert.deepEqual(parsedPath.skillIds, path.skillIds);
  assert.equal(parseGeneratedPath(JSON.stringify({ goalId: "x" })), null);
  assert.equal(parseGeneratedPath("nope"), null);
});

test("answersFromProfile prefills the adjust flow", () => {
  const profile = buildProfile(completeAnswers(), "2026-12-25T00:00:00.000Z");
  const answers = answersFromProfile(profile);
  assert.equal(answers.goal, "ai-engineer-job");
  assert.equal(answers.ratings.apis, "strong");
  assert.equal(isOnboardingComplete(answers), true);
});
