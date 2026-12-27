import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  emptyCoreState,
  hasCoreData,
  parseCoreState,
  coreStateToRow,
  rowToCoreState,
  isMissingTableError,
  mergeCoreState,
} = require("../node_modules/.cache/devlearn-tests/lib/coreStateSync.js");

const profile = (updatedAt, weeklyHours = 5) => ({
  version: 1,
  experienceBand: "2-5",
  currentRole: "backend",
  stack: ["java"],
  ratings: { python: "basic" },
  goal: "ai-engineer-job",
  timelineMonths: 6,
  weeklyHours,
  learningStyle: "mixed",
  freeOnly: true,
  depthPreference: "core",
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt,
});

const path = (goalId = "ai-engineer-job") => ({
  version: 1,
  graphVersion: "1",
  goalId,
  templateId: "core",
  depthPreference: "core",
  profileSnapshot: profile("2026-12-20T00:00:00.000Z"),
  startDate: "2026-12-21",
  estimatedEndDate: "2027-06-21",
  totalWeeks: 26,
  totalHours: 130,
  weeklyHours: 5,
  fitsTimeline: true,
  requiredWeeklyHours: 5,
  weeks: [],
  skillIds: ["python-basics"],
  projectIds: [],
  completedSkillIds: [],
  completedProjectIds: [],
  skipped: [],
  trimmed: [],
  messages: [],
});

const state = (overrides = {}) => ({ ...emptyCoreState(), ...overrides });

test("skill completions union; done beats known; same state keeps latest", () => {
  const local = state({
    skillCompletions: {
      a: { skillId: "a", completedAt: "2026-12-21T00:00:00.000Z", state: "known" },
      b: { skillId: "b", completedAt: "2026-12-21T00:00:00.000Z", state: "done" },
      c: { skillId: "c", completedAt: "2026-12-25T00:00:00.000Z", state: "done" },
    },
  });
  const cloud = state({
    skillCompletions: {
      a: { skillId: "a", completedAt: "2026-12-20T00:00:00.000Z", state: "done" },
      b: { skillId: "b", completedAt: "2026-12-26T00:00:00.000Z", state: "known" },
      c: { skillId: "c", completedAt: "2026-12-22T00:00:00.000Z", state: "done" },
      d: { skillId: "d", completedAt: "2026-12-22T00:00:00.000Z", state: "known" },
    },
  });
  const { state: merged } = mergeCoreState(local, cloud);
  assert.equal(merged.skillCompletions.a.state, "done"); // done beats newer known
  assert.equal(merged.skillCompletions.b.state, "done"); // done beats newer known
  assert.equal(merged.skillCompletions.c.completedAt, "2026-12-25T00:00:00.000Z");
  assert.equal(merged.skillCompletions.d.state, "known"); // union keeps cloud-only
});

test("project completions union checklist, validation, latest completion and evidence", () => {
  const local = state({
    projectCompletions: {
      p1: {
        projectId: "p1",
        checkedItems: ["api", "tests"],
        evidenceUrl: "https://github.com/example/local",
        notes: "local notes",
        selfValidated: false,
        completedAt: "2026-12-24T00:00:00.000Z",
      },
      p2: {
        projectId: "p2", checkedItems: [], evidenceUrl: "", notes: "",
        selfValidated: false, completedAt: "",
      },
    },
  });
  const cloud = state({
    projectCompletions: {
      p1: {
        projectId: "p1",
        checkedItems: ["tests", "readme"],
        evidenceUrl: "",
        notes: "cloud notes",
        selfValidated: true,
        completedAt: "2026-12-26T00:00:00.000Z",
      },
    },
  });
  const { state: merged } = mergeCoreState(local, cloud);
  assert.deepEqual(merged.projectCompletions.p1.checkedItems, ["api", "tests", "readme"]);
  assert.equal(merged.projectCompletions.p1.selfValidated, true);
  assert.equal(merged.projectCompletions.p1.completedAt, "2026-12-26T00:00:00.000Z");
  // Later-completed side has no evidence: fall back to the non-empty one.
  assert.equal(merged.projectCompletions.p1.evidenceUrl, "https://github.com/example/local");
  assert.equal(merged.projectCompletions.p1.notes, "cloud notes");
  assert.ok(merged.projectCompletions.p2);
});

test("interview practice unions ticked items per skill", () => {
  const merged = mergeCoreState(
    state({ interviewPractice: { rag: ["explain chunking"], dsa: ["two pointers"] } }),
    state({ interviewPractice: { rag: ["explain chunking", "hybrid search"] } }),
  ).state;
  assert.deepEqual(merged.interviewPractice.rag, ["explain chunking", "hybrid search"]);
  assert.deepEqual(merged.interviewPractice.dsa, ["two pointers"]);
});

test("profile and path travel as a pair from the later side", () => {
  const local = state({
    profile: profile("2026-12-26T00:00:00.000Z", 5),
    path: path(),
    updatedAt: "2026-12-26T00:00:00.000Z",
  });
  const cloud = state({
    profile: profile("2026-12-24T00:00:00.000Z", 10),
    path: path(),
    updatedAt: "2026-12-24T00:00:00.000Z",
  });
  const localWins = mergeCoreState(local, cloud);
  assert.equal(localWins.profileSource, "local");
  assert.equal(localWins.cloudReplacedLocal, false);
  assert.equal(localWins.state.profile.weeklyHours, 5);
  assert.equal(localWins.state.updatedAt, "2026-12-26T00:00:00.000Z");

  const cloudWins = mergeCoreState(cloud, local);
  assert.equal(cloudWins.profileSource, "cloud");
  assert.equal(cloudWins.cloudReplacedLocal, true);
  assert.equal(cloudWins.state.profile.weeklyHours, 5);

  // Identical pair from the cloud is not a replacement worth noting.
  const identical = mergeCoreState(
    state({ profile: profile(""), path: path(), updatedAt: "2026-12-20T00:00:00.000Z" }),
    state({ profile: profile(""), path: path(), updatedAt: "2026-12-27T00:00:00.000Z" }),
  );
  assert.equal(identical.profileSource, "cloud");
  assert.equal(identical.cloudReplacedLocal, false);

  // Profile timestamp falls back to the state timestamp when absent.
  const noProfileTime = mergeCoreState(
    state({ profile: profile(""), path: path(), updatedAt: "2026-12-20T00:00:00.000Z" }),
    state({ profile: profile(""), path: path(), updatedAt: "2026-12-25T00:00:00.000Z" }),
  );
  assert.equal(noProfileTime.profileSource, "cloud");
});

test("claim cases: empty cloud keeps local, empty local takes cloud, both empty stays empty", () => {
  const local = state({
    profile: profile("2026-12-26T00:00:00.000Z"),
    path: path(),
    skillCompletions: { a: { skillId: "a", completedAt: "2026-12-26T00:00:00.000Z", state: "done" } },
    updatedAt: "2026-12-26T00:00:00.000Z",
  });
  assert.equal(hasCoreData(emptyCoreState()), false);
  assert.equal(hasCoreData(local), true);

  const claimLocal = mergeCoreState(local, emptyCoreState());
  assert.equal(claimLocal.profileSource, "local");
  assert.deepEqual(claimLocal.state.skillCompletions, local.skillCompletions);

  const claimCloud = mergeCoreState(emptyCoreState(), local);
  assert.equal(claimCloud.profileSource, "cloud");
  assert.equal(claimCloud.cloudReplacedLocal, false); // nothing local to replace
  assert.equal(claimCloud.state.profile.goal, "ai-engineer-job");

  const bothEmpty = mergeCoreState(emptyCoreState(), emptyCoreState());
  assert.equal(bothEmpty.profileSource, "none");
  assert.equal(hasCoreData(bothEmpty.state), false);
});

test("missing-table detection covers Postgres, PostgREST and message-only errors", () => {
  assert.equal(isMissingTableError({ code: "42P01", message: "relation does not exist" }), true);
  assert.equal(isMissingTableError({ code: "PGRST205", message: "Could not find the table" }), true);
  assert.equal(isMissingTableError({ message: "Could not find the table 'public.learner_core_state' in the schema cache" }), true);
  assert.equal(isMissingTableError({ message: 'relation "public.learner_core_state" does not exist' }), true);
  assert.equal(isMissingTableError({ code: "42501", message: "permission denied" }), false);
  assert.equal(isMissingTableError(new Error("network unreachable")), false);
  assert.equal(isMissingTableError(null), false);
  assert.equal(isMissingTableError(undefined), false);
});

test("row serialisation round-trips through rowToCoreState", () => {
  const original = state({
    profile: profile("2026-12-26T00:00:00.000Z"),
    path: path(),
    skillCompletions: { a: { skillId: "a", completedAt: "2026-12-26T00:00:00.000Z", state: "known" } },
    projectCompletions: {
      p1: {
        projectId: "p1", checkedItems: ["api"], evidenceUrl: "https://example.com",
        notes: "", selfValidated: true, completedAt: "2026-12-26T00:00:00.000Z",
      },
    },
    interviewPractice: { rag: ["explain chunking"] },
    updatedAt: "2026-12-26T12:00:00.000Z",
  });
  const row = coreStateToRow("user-1", original, 3);
  assert.equal(row.user_id, "user-1");
  assert.equal(row.version, 3);
  assert.equal(row.updated_at, "2026-12-26T12:00:00.000Z");
  assert.deepEqual(rowToCoreState(row), original);
});

test("malformed core state parses leniently, non-objects return null", () => {
  assert.equal(parseCoreState(null), null);
  assert.equal(parseCoreState("nope"), null);
  assert.equal(parseCoreState([]), null);
  assert.equal(rowToCoreState(null), null);

  const parsed = parseCoreState({
    profile: { bogus: true },
    path: "not-a-path",
    skillCompletions: { a: { completedAt: "2026-12-26T00:00:00.000Z" }, bad: { nope: 1 } },
    projectCompletions: "junk",
    interviewPractice: { rag: ["item", 42] },
    updatedAt: 123,
  });
  assert.equal(parsed.profile, null);
  assert.equal(parsed.path, null);
  assert.deepEqual(Object.keys(parsed.skillCompletions), ["a"]);
  assert.deepEqual(parsed.projectCompletions, {});
  assert.deepEqual(parsed.interviewPractice, { rag: ["item"] });
  assert.equal(parsed.updatedAt, "");
});
