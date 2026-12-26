import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { loadValue, loadWeeks, loadProjects, readLocalProgress, persistProgress, mergeProgress, mergeBackupProgress, isProgressSnapshot, STORAGE_KEYS } =
  require("../node_modules/.cache/devlearn-tests/lib/progressStorage.js");
const { unifiedWeeks } = require("../node_modules/.cache/devlearn-tests/data/unifiedCurriculum.js");

function memoryStorage(seed = {}) {
  const values = new Map(Object.entries(seed));
  globalThis.localStorage = {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
  return values;
}

test("loadValue returns fallback for missing or malformed JSON", () => {
  memoryStorage({ broken: "{" });
  assert.deepEqual(loadValue("missing", { ok: true }), { ok: true });
  assert.deepEqual(loadValue("broken", []), []);
});

test("loadWeeks restores completion by task id without losing new curriculum tasks", () => {
  const seed = [{ week: 1, title: "One", focus: "", tasks: [{ id: "a", title: "A", done: false }, { id: "b", title: "B", done: false }] }];
  memoryStorage({ weeks: JSON.stringify([{ week: 1, tasks: [{ id: "a", done: true }] }]) });
  assert.deepEqual(loadWeeks("weeks", seed)[0].tasks.map((task) => task.done), [true, false]);
});

test("loadProjects preserves starter statuses and custom projects", () => {
  memoryStorage({ [STORAGE_KEYS.projects]: JSON.stringify([{ id: "starter-api", status: "Completed" }, { id: "custom", name: "Mine", status: "Planned" }]) });
  const projects = loadProjects();
  assert.equal(projects.find((project) => project.id === "starter-api")?.status, "Completed");
  assert.equal(projects.some((project) => project.id === "custom"), true);
});

test("persistProgress writes all local progress keys and readLocalProgress restores them", () => {
  const values = memoryStorage();
  const snapshot = {
    weeks: unifiedWeeks, notes: [], projects: [], goal: "5 hours",
    goalPlan: { startDate: "2027-01-04", targetDate: "2027-06-21", started: true },
    review: { wins: "done", blockers: "", next: "continue" }, dsaDone: ["two-sum"],
  };
  persistProgress(snapshot);
  assert.equal(JSON.parse(values.get(STORAGE_KEYS.goalPlan)).startDate, "2027-01-04");
  assert.equal(readLocalProgress().goal, "5 hours");
  assert.deepEqual(readLocalProgress().dsaDone, ["two-sum"]);
});

test("mergeProgress combines completed tasks, notes, projects and DSA items without duplicates", () => {
  memoryStorage();
  const base = { weeks: unifiedWeeks, notes: [], projects: [], goal: "4 hours", goalPlan: { startDate: "2027-01-04", targetDate: "2027-06-21", started: true }, review: { wins: "", blockers: "", next: "" }, dsaDone: [] };
  const local = { ...base, weeks: base.weeks.map((week, index) => index === 0 ? { ...week, tasks: week.tasks.map((task, i) => ({ ...task, done: i === 0 })) } : week), notes: [{ id: "n1", title: "Local" }], projects: [{ id: "p1", name: "Local" }], dsaDone: ["a"] };
  const cloud = { ...base, weeks: base.weeks.map((week, index) => index === 0 ? { ...week, tasks: week.tasks.map((task, i) => ({ ...task, done: i === 1 })) } : week), notes: [{ id: "n2", title: "Cloud" }], projects: [{ id: "p2", name: "Cloud" }], dsaDone: ["a", "b"] };
  const merged = mergeProgress(local, cloud);
  assert.deepEqual(merged.weeks[0].tasks.slice(0, 2).map((task) => task.done), [true, true]);
  assert.deepEqual(merged.notes.map((note) => note.id).sort(), ["n1", "n2"]);
  assert.deepEqual(merged.projects.map((project) => project.id).sort(), ["p1", "p2"]);
  assert.deepEqual(merged.dsaDone.sort(), ["a", "b"]);
  assert.equal(merged.goalPlan.startDate, "2027-01-04");
});


test("deleted notes and projects stay deleted when local and cloud snapshots merge", () => {
  memoryStorage();
  const base = {
    weeks: unifiedWeeks, notes: [], projects: [], goal: "4 hours",
    goalPlan: { startDate: "", targetDate: "", started: false },
    review: { wins: "", blockers: "", next: "" }, dsaDone: [],
    deletedNoteIds: [], deletedProjectIds: [],
  };
  const local = {
    ...base,
    notes: [{ id: "note-1", title: "Local note" }],
    projects: [{ id: "project-1", name: "Local project" }],
    deletedNoteIds: ["note-1"],
    deletedProjectIds: ["project-1", "starter-api"],
  };
  const cloud = {
    ...base,
    notes: [{ id: "note-1", title: "Cloud copy" }, { id: "note-2", title: "Keep me" }],
    projects: [{ id: "project-1", name: "Cloud copy" }, { id: "project-2", name: "Keep me" }],
  };
  const merged = mergeProgress(local, cloud);
  assert.deepEqual(merged.notes.map((item) => item.id), ["note-2"]);
  assert.deepEqual(merged.projects.map((item) => item.id), ["project-2"]);
  assert.deepEqual(merged.deletedNoteIds, ["note-1"]);
  assert.deepEqual(merged.deletedProjectIds, ["project-1", "starter-api"]);
});

test("deleted starter projects are not silently reseeded on this device", () => {
  memoryStorage({ [STORAGE_KEYS.deletedProjectIds]: JSON.stringify(["starter-api"]) });
  assert.equal(loadProjects().some((project) => project.id === "starter-api"), false);
});


test("cloud snapshot validation rejects malformed data before merge", () => {
  const valid = {
    weeks: unifiedWeeks, notes: [], projects: [], goal: "4 hours",
    goalPlan: { startDate: "", targetDate: "", started: false },
    review: { wins: "", blockers: "", next: "" }, dsaDone: [],
  };
  assert.equal(isProgressSnapshot(valid), true);
  assert.equal(isProgressSnapshot({ ...valid, notes: [{ id: "bad" }] }), false);
  assert.equal(isProgressSnapshot({ ...valid, weeks: "not-an-array" }), false);
  assert.equal(isProgressSnapshot(null), false);
});

 
test("latest task timestamp wins even when the newer value is unchecked", () => {
  memoryStorage();
  const taskId = unifiedWeeks[0].tasks[0].id;
  const base = {
    weeks: unifiedWeeks, notes: [], projects: [], goal: "4 hours",
    goalPlan: { startDate: "", targetDate: "", started: false },
    review: { wins: "", blockers: "", next: "" }, dsaDone: [],
  };
  const local = {
    ...base,
    weeks: base.weeks.map((week, index) => index === 0
      ? { ...week, tasks: week.tasks.map((task) => task.id === taskId ? { ...task, done: false } : task) }
      : week),
    taskUpdatedAt: { [taskId]: "2026-12-08T10:00:00.000Z" },
  };
  const cloud = {
    ...base,
    weeks: base.weeks.map((week, index) => index === 0
      ? { ...week, tasks: week.tasks.map((task) => task.id === taskId ? { ...task, done: true } : task) }
      : week),
    taskUpdatedAt: { [taskId]: "2026-12-08T09:00:00.000Z" },
  };
  const merged = mergeProgress(local, cloud);
  assert.equal(merged.weeks[0].tasks[0].done, false);
});


test("backup merge does not apply old deletion markers to current notes or projects", () => {
  const base = {
    weeks: unifiedWeeks, notes: [], projects: [], goal: "4 hours",
    goalPlan: { startDate: "", targetDate: "", started: false },
    review: { wins: "", blockers: "", next: "" }, dsaDone: [],
  };
  const backup = {
    ...base,
    notes: [{ id: "n1", title: "Restored", category: "General", body: "Backup copy", date: "2026-12-08" }],
    deletedNoteIds: ["n2"],
    deletedProjectIds: ["p2"],
  };
  const current = {
    ...base,
    notes: [{ id: "n2", title: "Keep current", category: "General", body: "Current copy", date: "2026-12-08" }],
    projects: [{ id: "p2", name: "Keep current", description: "Current", status: "In progress", stack: "TS" }],
  };
  const merged = mergeBackupProgress(backup, current);
  assert.deepEqual(merged.notes.map((item) => item.id).sort(), ["n1", "n2"]);
  assert.deepEqual(merged.projects.map((item) => item.id), ["p2"]);
});

test("fresh visitor inherits no seed projects, notes or preset goal", () => {
  memoryStorage({});
  assert.deepEqual(loadProjects(), []);
  const local = readLocalProgress();
  assert.deepEqual(local.projects, []);
  assert.deepEqual(local.notes, []);
  assert.equal(local.goal, "");
});

test("existing saved projects are preserved as-is", () => {
  memoryStorage({ [STORAGE_KEYS.projects]: JSON.stringify([
    { id: "p1", name: "High-performance REST API", description: "x", status: "Completed", stack: "Node" },
    { id: "mine", name: "Mine", description: "y", status: "Planned", stack: "React" },
  ]) });
  const projects = loadProjects();
  assert.equal(projects.length, 2);
  assert.equal(projects[0].status, "Completed");
});
