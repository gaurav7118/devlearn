import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { generatePath, interviewWeight, stackTrack } = require("../node_modules/.cache/devlearn-tests/lib/pathEngine.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");
const { migratePayload, validateGeneratedPath, boundedStringArray } = require("../node_modules/.cache/devlearn-tests/lib/payloadValidation.js");
const { parseGeneratedPath, parseLearnerProfile, parseSkillCompletions } = require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");
const { parseCoreState } = require("../node_modules/.cache/devlearn-tests/lib/coreStateSync.js");
const { sanitizeNotes, sanitizeProjects } = require("../node_modules/.cache/devlearn-tests/lib/progressStorage.js");
const { isDeleteConfirmed, classifyDeletionResult, deletionRequestMailto } = require("../node_modules/.cache/devlearn-tests/lib/accountDeletion.js");

const profile = (overrides = {}) => ({
  version: 1, experienceBand: "5+", currentRole: "backend",
  stack: ["python", "sql", "docker"],
  ratings: { python: "comfortable", apis: "strong", databases: "comfortable", cloud: "basic", "ml-basics": "basic" },
  goal: "ai-engineer-job", timelineMonths: 6, weeklyHours: 5, studyDays: [1, 3, 6],
  learningStyle: "projects", freeOnly: true, depthPreference: "core",
  createdAt: "2027-01-04T00:00:00.000Z", updatedAt: "2027-01-04T00:00:00.000Z",
  ...overrides,
});

test("engine sets are graph data: protected/basic/interview flags present", () => {
  const byId = new Map(SKILL_GRAPH.skills.map((s) => [s.id, s]));
  for (const id of ["embeddings", "vector-databases", "docker-deployment", "fastapi-services"]) {
    assert.equal(byId.get(id).ratingProtected, true, id);
  }
  for (const id of ["dev-environment", "git-github", "json-data-formats"]) {
    assert.equal(byId.get(id).experiencedBasic, true, id);
  }
  assert.deepEqual(byId.get("dsa-interview").interviewRounds, ["dsa"]);
  assert.equal(SKILL_GRAPH.phases.find((p) => p.id === "career").deferrable, true);
  assert.equal(SKILL_GRAPH.stackTracks[0].id, "typescript");
});

test("audit persona path unchanged after data-driven refactor", () => {
  const path = generatePath(profile(), SKILL_GRAPH, { startDate: "2027-01-04" });
  // Batch 1 locked maths: 166.8h at 5h/week = 34 weeks, strict cap.
  assert.equal(path.totalHours, 166.8);
  assert.equal(path.totalWeeks, 34);
  assert.ok(path.weeks.every((w) => w.hours <= 5));
  assert.ok(path.skillIds.includes("embeddings"), "rating-protected skill kept");
  assert.ok(!path.skillIds.includes("git-github"), "experienced basic skipped");
});

test("stackTrack and interviewWeight read graph data", () => {
  assert.equal(stackTrack(profile({ currentRole: "frontend", stack: [] }), SKILL_GRAPH), "typescript");
  assert.equal(stackTrack(profile({ stack: ["react"] }), SKILL_GRAPH), "typescript");
  assert.equal(stackTrack(profile(), SKILL_GRAPH), "python");
  const interviewer = profile({
    goal: "ai-interview-prep",
    interview: { targetRole: "ai-engineer", companyType: "big-tech", weeksUntilInterview: 6, rounds: ["dsa"], weakestRounds: ["dsa"] },
  });
  assert.ok(interviewWeight(interviewer, "dsa-interview", SKILL_GRAPH) > 2);
  assert.equal(interviewWeight(profile(), "dsa-interview", SKILL_GRAPH), 1);
});

test("deep path validation rejects corrupt weeks/items/totals", () => {
  const path = generatePath(profile(), SKILL_GRAPH, { startDate: "2027-01-04" });
  assert.ok(validateGeneratedPath(path));
  assert.ok(parseGeneratedPath(JSON.stringify(path)));
  const corrupt = JSON.parse(JSON.stringify(path));
  corrupt.weeks[0].items[0].hours = "lots";
  assert.equal(validateGeneratedPath(corrupt), null);
  assert.equal(parseGeneratedPath(JSON.stringify(corrupt)), null);
  const badDate = { ...path, startDate: "2027-02-30" };
  assert.equal(validateGeneratedPath(badDate), null);
  const huge = { ...path, totalWeeks: 99999 };
  assert.equal(validateGeneratedPath(huge), null);
  const badSnapshot = { ...path, profileSnapshot: { goal: 42 } };
  assert.equal(parseGeneratedPath(JSON.stringify(badSnapshot)), null);
});

test("profile validation enforces ranges and caps", () => {
  assert.ok(parseLearnerProfile(JSON.stringify(profile())));
  assert.equal(parseLearnerProfile(JSON.stringify(profile({ weeklyHours: 500 }))), null);
  assert.equal(parseLearnerProfile(JSON.stringify(profile({ timelineMonths: -1 }))), null);
  assert.equal(parseLearnerProfile(JSON.stringify(profile({ stack: Array(100).fill("python") }))), null);
  // v0 profile (string numbers, no defaults) migrates.
  const v0 = profile({ weeklyHours: "5" });
  delete v0.version; delete v0.freeOnly; delete v0.depthPreference;
  const migrated = parseLearnerProfile(JSON.stringify(v0));
  assert.equal(migrated.weeklyHours, 5);
  assert.equal(migrated.depthPreference, "core");
});

test("migration harness: envelope unwrap, future version, corrupt preserved", () => {
  const core = migratePayload("core", { version: 1, state: { profile: null } });
  assert.equal(core.ok, true);
  assert.equal(core.value.skillCompletions && typeof core.value.skillCompletions, "object");
  const future = migratePayload("profile", { version: 99 });
  assert.equal(future.ok, false);
  assert.deepEqual(future.preservedRaw, { version: 99 });
  assert.equal(migratePayload("path", "nope").ok, false);
  assert.ok(parseCoreState({ version: 1, state: { profile: profile(), skillCompletions: {}, projectCompletions: {}, interviewPractice: {}, updatedAt: "" } }));
});

test("completions and legacy records drop malformed entries", () => {
  const completions = parseSkillCompletions(JSON.stringify({
    embeddings: { skillId: "embeddings", completedAt: "2027-01-05T00:00:00.000Z", state: "done" },
    broken: { completedAt: "not-a-date" },
    alsoBroken: "yes",
  }));
  assert.deepEqual(Object.keys(completions), ["embeddings"]);
  assert.equal(sanitizeNotes([{ id: "1", title: "t", category: "c", body: "b", date: "d" }, { id: 2 }, "x"]).length, 1);
  assert.equal(sanitizeProjects([{ id: "1", name: "n", description: "d", status: "Planned", stack: "s" }, null]).length, 1);
  assert.deepEqual(boundedStringArray(["a", "b", "unknown"], 10, 10, new Set(["a", "b"])), ["a", "b"]);
  assert.equal(boundedStringArray(["a", 1], 10, 10), null);
});

test("account deletion helpers: confirm phrase, classification, mailto", () => {
  assert.equal(isDeleteConfirmed("DELETE"), true);
  assert.equal(isDeleteConfirmed(" delete "), false);
  assert.equal(isDeleteConfirmed(""), false);
  assert.deepEqual(classifyDeletionResult(null, { deleted: true }), { status: "deleted" });
  assert.equal(classifyDeletionResult({ message: "Function not found", status: 404 }, null).status, "fallback");
  assert.equal(classifyDeletionResult({ message: "boom" }, null).status, "fallback");
  assert.equal(classifyDeletionResult(null, { deleted: false }).status, "fallback");
  assert.ok(deletionRequestMailto("a@b.in").startsWith("mailto:support@devlearner.co.in?subject="));
});
