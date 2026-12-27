import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { toggleWeekTask, createNote, createProject, createBackupPayload, parseBackupPayload } =
  require("../node_modules/.cache/devlearn-tests/lib/workspaceActions.js");

test("task completion toggles only the selected task", () => {
  const weeks = [{ week: 1, title: "One", focus: "", tasks: [{ id: "a", title: "A", done: false }, { id: "b", title: "B", done: false }] }];
  const result = toggleWeekTask(weeks, 1, "a");
  assert.deepEqual(result[0].tasks.map((task) => task.done), [true, false]);
  assert.equal(weeks[0].tasks[0].done, false);
});

test("note creation trims user input and preserves category/date", () => {
  assert.deepEqual(createNote({ id: "n1", title: "  RAG  ", body: "  chunks  ", category: "AI", date: "8 Dec" }),
    { id: "n1", title: "RAG", body: "chunks", category: "AI", date: "8 Dec" });
});

test("project creation trims fields and starts in Planned status", () => {
  assert.deepEqual(createProject({ id: "p1", name: "  Agent  ", description: "  demo ", stack: " TS " }),
    { id: "p1", name: "Agent", description: "demo", stack: "TS", status: "Planned" });
});

test("backup payload includes progress and export timestamp", () => {
  const payload = createBackupPayload({ weeks: [], notes: [], projects: [], goal: "4 hours", goalPlan: { startDate: "2027-01-04", targetDate: "2027-06-21" }, review: { wins: "", blockers: "", next: "" }, dsaDone: [] }, "2026-12-08T00:00:00.000Z");
  assert.equal(payload.curriculumVersion, 1);
  assert.equal(payload.goalPlan.startDate, "2027-01-04");
  assert.equal(payload.exportedAt, "2026-12-08T00:00:00.000Z");
});


test("backup parser accepts a valid exported snapshot and normalizes optional metadata", () => {
  const payload = createBackupPayload({
    weeks: [{ week: 1, title: "One", focus: "", tasks: [{ id: "t1", title: "Task", done: true }] }],
    notes: [], projects: [], goal: "4 hours",
    goalPlan: { startDate: "", targetDate: "", started: false },
    review: { wins: "", blockers: "", next: "" }, dsaDone: [],
  }, "2026-12-08T00:00:00.000Z");
  const parsed = parseBackupPayload(JSON.stringify(payload));
  assert.deepEqual(parsed.deletedNoteIds, []);
  assert.deepEqual(parsed.deletedProjectIds, []);
  assert.deepEqual(parsed.taskUpdatedAt, {});
  assert.equal(parsed.weeks[0].tasks[0].done, true);
});

test("backup payload round-trips core state and old backups still parse", () => {
  const progress = {
    weeks: [], notes: [], projects: [], goal: "4 hours",
    goalPlan: { startDate: "", targetDate: "", started: false },
    review: { wins: "", blockers: "", next: "" }, dsaDone: [],
  };
  const coreState = {
    profile: {
      version: 1, experienceBand: "2-5", currentRole: "backend", stack: ["java"],
      ratings: {}, goal: "ai-engineer-job", timelineMonths: 6, weeklyHours: 5,
      learningStyle: "mixed", freeOnly: true, depthPreference: "core",
      createdAt: "2026-12-20T00:00:00.000Z", updatedAt: "2026-12-26T00:00:00.000Z",
    },
    path: null,
    skillCompletions: { a: { skillId: "a", completedAt: "2026-12-26T00:00:00.000Z", state: "done" } },
    projectCompletions: {},
    interviewPractice: { rag: ["explain chunking"] },
    updatedAt: "2026-12-26T00:00:00.000Z",
  };
  const withCore = parseBackupPayload(
    JSON.stringify(createBackupPayload(progress, "2026-12-27T00:00:00.000Z", coreState)),
  );
  assert.equal(withCore.coreState.profile.goal, "ai-engineer-job");
  assert.equal(withCore.coreState.skillCompletions.a.state, "done");
  assert.deepEqual(withCore.coreState.interviewPractice, { rag: ["explain chunking"] });

  // Pre-Phase-2c backup: no coreState key at all.
  const oldBackup = parseBackupPayload(
    JSON.stringify(createBackupPayload(progress, "2026-12-08T00:00:00.000Z")),
  );
  assert.equal(oldBackup.coreState, undefined);

  // Invalid coreState is ignored, not fatal to the import.
  const invalidCore = parseBackupPayload(JSON.stringify({
    ...createBackupPayload(progress, "2026-12-27T00:00:00.000Z"),
    coreState: "junk",
  }));
  assert.equal(invalidCore.coreState, undefined);
  assert.equal(invalidCore.goal, "4 hours");
});

test("backup parser rejects unsupported or malformed backup files", () => {
  assert.throws(() => parseBackupPayload("{"), /valid JSON/);
  assert.throws(() => parseBackupPayload(JSON.stringify({ curriculumVersion: 9 })), /not supported/);
  assert.throws(() => parseBackupPayload(JSON.stringify({ curriculumVersion: 1, weeks: [] })), /incomplete/);
});
