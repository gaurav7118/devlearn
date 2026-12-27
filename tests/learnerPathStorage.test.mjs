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
  relevantRatingKeys,
  reconcileAnswers,
  assumedRatingKeys,
  completeRatings,
  isStudentAnswers,
  parseProjectCompletions,
  emptyProjectCompletion,
  isProjectReadyToComplete,
  projectCompletionButtonLabel,
  parseInterviewProfile,
  parseInterviewPractice,
  toggleInterviewPracticeItem,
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
  assert.equal(parsed.weeklyHours, 0); // out-of-range hours reset to unset, never silently defaulted
});

test("step completeness gates each question", () => {
  const answers = emptyAnswers();
  assert.equal(isStepComplete(answers, 0), false);
  assert.equal(isStepComplete(answers, 2), true); // stack may be empty
  assert.equal(isOnboardingComplete(answers), false);
  assert.equal(isOnboardingComplete(completeAnswers()), true);
  const missingRating = completeAnswers();
  delete missingRating.ratings.apis; // backend role: apis is relevant
  assert.equal(isStepComplete(missingRating, 3), false);
  const assumedMissing = completeAnswers();
  delete assumedMissing.ratings["ml-basics"]; // ML basics is always asked now (audit)
  assert.equal(isStepComplete(assumedMissing, 3), false);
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

test("ratings adapt to role/stack: frontend-only is not asked Python/APIs/DB/cloud", () => {
  const frontend = { ...emptyAnswers(), experienceBand: "2-5", currentRole: "frontend", stack: ["react", "javascript"] };
  assert.deepEqual(relevantRatingKeys(frontend), ["ml-basics"]);
  assert.deepEqual(assumedRatingKeys(frontend), ["python", "apis", "databases", "cloud"]);
  assert.equal(isStepComplete(frontend, 3), false); // ML basics still needs a rating
  assert.equal(isStepComplete({ ...frontend, ratings: { "ml-basics": "none" } }, 3), true);
  assert.deepEqual(completeRatings(frontend), {
    python: "none", apis: "none", databases: "none", cloud: "none", "ml-basics": "none",
  });
  const backend = { ...emptyAnswers(), experienceBand: "2-5", currentRole: "backend", stack: ["java", "spring"] };
  assert.deepEqual(relevantRatingKeys(backend), ["apis", "databases", "cloud", "ml-basics"]);
  const student = { ...emptyAnswers(), experienceBand: "student", currentRole: "student", stack: ["python"] };
  assert.equal(isStudentAnswers(student), true);
  assert.deepEqual(relevantRatingKeys(student), ["python", "ml-basics"]);
  // A rating above none is never hidden, even if not otherwise relevant.
  const hidden = { ...frontend, ratings: { python: "comfortable" } };
  assert.deepEqual(relevantRatingKeys(hidden), ["python", "ml-basics"]);
});

test("project completion storage round-trips and gates on checklist+evidence+validation", () => {
  const mustHaves = ["Runs end to end", "README explains failures"];
  const completion = emptyProjectCompletion("proj-agent");
  assert.equal(isProjectReadyToComplete(mustHaves, completion), false);
  assert.equal(
    projectCompletionButtonLabel(mustHaves, completion),
    "Mark complete · 0 of 2 must-haves",
  );
  completion.checkedItems = [mustHaves[0]];
  assert.equal(
    projectCompletionButtonLabel(mustHaves, completion),
    "Mark complete · 1 of 2 must-haves",
  );
  completion.checkedItems = [...mustHaves];
  assert.equal(isProjectReadyToComplete(mustHaves, completion), false);
  assert.equal(projectCompletionButtonLabel(mustHaves, completion), "Add evidence to complete");
  completion.evidenceUrl = "https://github.com/gaurav7118/agent";
  assert.equal(projectCompletionButtonLabel(mustHaves, completion), "Self-validate to complete");
  completion.selfValidated = true;
  assert.equal(isProjectReadyToComplete(mustHaves, completion), true);
  assert.equal(projectCompletionButtonLabel(mustHaves, completion), "Mark complete");
  const parsed = parseProjectCompletions(JSON.stringify({ "proj-agent": completion, bad: 42 }));
  assert.deepEqual(parsed["proj-agent"], completion);
  assert.equal(parsed.bad, undefined);
  assert.deepEqual(parseProjectCompletions("nope"), {});
  assert.deepEqual(parseProjectCompletions(null), {});
});

test("experience band and role stay consistent (no 5+ years student)", () => {
  const experienced = { ...emptyAnswers(), experienceBand: "5+", currentRole: "backend" };
  const asStudent = reconcileAnswers(experienced, { currentRole: "student" });
  assert.equal(asStudent.experienceBand, "student");
  assert.equal(asStudent.currentRole, "student");
  const backToExperienced = reconcileAnswers(asStudent, { experienceBand: "5+" });
  assert.equal(backToExperienced.experienceBand, "5+");
  assert.equal(backToExperienced.currentRole, "");
  const studentBand = reconcileAnswers(experienced, { experienceBand: "student" });
  assert.equal(studentBand.currentRole, "student");
  const professionalRole = reconcileAnswers(studentBand, { currentRole: "frontend" });
  assert.equal(professionalRole.experienceBand, "");
  assert.equal(professionalRole.currentRole, "frontend");
});

test("opened resources parse defensively and dedupe", () => {
  const { parseOpenedResources } =
    require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");
  assert.deepEqual(parseOpenedResources(null), []);
  assert.deepEqual(parseOpenedResources("nope"), []);
  assert.deepEqual(parseOpenedResources('{"a":1}'), []);
  assert.deepEqual(parseOpenedResources('["numpy","numpy","",42,"git"]'), ["numpy", "git"]);
});

test("undo snapshot restores exact previous skill states", () => {
  const { setSkillState } =
    require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");
  const previous = {
    git: { skillId: "git", completedAt: "2026-12-20T00:00:00Z", state: "known" },
  };
  // Checkbox applies immediately; the toast keeps `previous` untouched
  // (setSkillState is pure), so Undo restores it exactly, timestamps too.
  const next = setSkillState(previous, "numpy", "done", "2026-12-26T00:00:00Z");
  assert.equal(next.numpy.state, "done");
  assert.deepEqual(previous, {
    git: { skillId: "git", completedAt: "2026-12-20T00:00:00Z", state: "known" },
  });
  const knownToo = setSkillState(next, "git", "done", "2026-12-26T01:00:00Z");
  assert.equal(knownToo.git.state, "done");
  assert.equal(previous.git.state, "known");
});

test("interview answers: step gating, profile build, parse round-trip, back-compat", () => {
  const answers = {
    ...emptyAnswers(), step: 5, goal: "ai-interview-prep",
    experienceBand: "2-5", currentRole: "backend", stack: ["python"],
    ratings: {}, weeklyHours: 8, depthPreference: "core",
    interviewTargetRole: "ai-engineer", interviewCompanyType: "big-tech",
    interviewWeeks: 6, interviewRounds: ["dsa", "system-design"],
    interviewWeakestRounds: ["dsa", "behavioural"], // behavioural not expected: filtered
  };
  assert.equal(isStepComplete(answers, 2), true);
  assert.equal(isStepComplete(answers, 3), true);
  assert.equal(isStepComplete({ ...answers, interviewRounds: [] }, 3), false);
  assert.equal(isOnboardingComplete(answers), true);
  const profile = buildProfile(answers, "2027-01-04T00:00:00.000Z");
  assert.equal(profile.interview.companyType, "big-tech");
  assert.deepEqual(profile.interview.weakestRounds, ["dsa"]);
  assert.ok(Math.abs(profile.timelineMonths - 6 / 4.33) < 0.01);
  const parsed = parseLearnerProfile(JSON.stringify(profile));
  assert.deepEqual(parsed.interview, profile.interview);
  const restored = answersFromProfile(parsed);
  assert.equal(restored.interviewTargetRole, "ai-engineer");
  assert.deepEqual(restored.interviewRounds, ["dsa", "system-design"]);
  // Old profiles without interview still parse; malformed interview dropped.
  const legacy = { ...profile }; delete legacy.interview;
  assert.equal(parseLearnerProfile(JSON.stringify(legacy)).interview, undefined);
  assert.equal(parseInterviewProfile({ targetRole: "nope" }), null);
  assert.equal(parseInterviewProfile(null), null);
  // Autosave round-trip keeps interview answers.
  const autosaved = parseOnboardingAnswers(JSON.stringify(answers));
  assert.equal(autosaved.interviewCompanyType, "big-tech");
  assert.equal(autosaved.interviewWeeks, 6);
});

test("interview practice checklist toggles and parses defensively", () => {
  let practice = toggleInterviewPracticeItem({}, "dsa-interview", "Timed set");
  assert.deepEqual(practice, { "dsa-interview": ["Timed set"] });
  practice = toggleInterviewPracticeItem(practice, "dsa-interview", "Timed set");
  assert.deepEqual(practice, {});
  assert.deepEqual(parseInterviewPractice('{"a":["x","x",1],"b":"no"}'), { a: ["x"] });
  assert.deepEqual(parseInterviewPractice("nope"), {});
});
