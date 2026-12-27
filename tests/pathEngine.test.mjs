import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { generatePath, replanPath, interviewWeight, interviewCountdownWeeks } = require("../node_modules/.cache/devlearn-tests/lib/pathEngine.js");
const { SKILL_GRAPH, SKILLS } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");

const START = "2027-01-04";
const profile = (overrides = {}) => ({
  version: 1,
  experienceBand: "2-5",
  currentRole: "backend",
  stack: ["java", "spring"],
  ratings: {},
  goal: "ai-engineer-job",
  timelineMonths: 6,
  weeklyHours: 8,
  learningStyle: "projects",
  freeOnly: true,
  depthPreference: "core",
  createdAt: "2027-01-04T00:00:00.000Z",
  updatedAt: "2027-01-04T00:00:00.000Z",
  ...overrides,
});
const phaseOf = new Map(SKILLS.map((skill) => [skill.id, skill.phase]));
const phasesIn = (path) => [...new Set(path.skillIds.map((id) => phaseOf.get(id)))];

test("archetype A: backend dev skips broad basics, fast-tracks core AI skills, fits core in 6 months", () => {
  const path = generatePath(
    profile({ ratings: { apis: "strong", databases: "strong", cloud: "comfortable", python: "basic" } }),
    SKILL_GRAPH,
    { startDate: START },
  );
  assert.equal(path.templateId, "job-ready-core");
  assert.equal(path.fitsTimeline, true);
  assert.ok(path.totalWeeks <= 27, `expected ~26 weeks, got ${path.totalWeeks}`);
  const skipped = path.skipped.map((item) => item.skillId);
  assert.ok(skipped.includes("http-apis-basics"));
  assert.ok(skipped.includes("sql-basics"));
  assert.ok(!skipped.includes("docker-deployment"));
  assert.ok(path.skillIds.includes("docker-deployment"));
  assert.ok(path.skillIds.includes("fastapi-services"));
  assert.ok(path.skillIds.includes("vector-databases"));
  assert.ok(skipped.includes("dev-environment"));
  assert.ok(skipped.includes("git-github"));
  assert.ok(skipped.includes("json-data-formats"));
  assert.ok(path.skillIds.includes("rag-pipeline"));
  assert.ok(path.skillIds.includes("agent-frameworks"));
  // Depth theory is not in the default core path.
  assert.ok(!path.skillIds.includes("maths-linear-algebra"));
  assert.ok(!path.skillIds.includes("dsa-interview"));
});

test("archetype B: student gets foundations first and slack is reported honestly", () => {
  const path = generatePath(
    profile({
      experienceBand: "student",
      currentRole: "student",
      stack: [],
      ratings: { python: "basic" },
      timelineMonths: 9,
      weeklyHours: 12,
    }),
    SKILL_GRAPH,
    { startDate: START },
  );
  assert.equal(phasesIn(path)[0], "foundations");
  assert.ok(path.skillIds.indexOf("python-core") < path.skillIds.indexOf("llm-apis"));
  assert.ok(path.messages.some((message) => message.includes("slack")));
});

test("archetype C: frontend GenAI gets TypeScript variants and the first-shipped-feature template", () => {
  const path = generatePath(
    profile({
      experienceBand: "0-2",
      currentRole: "frontend",
      stack: ["react", "typescript"],
      ratings: { apis: "comfortable" },
      goal: "genai-at-work",
      timelineMonths: 3,
      weeklyHours: 8,
    }),
    SKILL_GRAPH,
    { startDate: START },
  );
  assert.equal(path.templateId, "first-shipped-feature");
  assert.equal(path.fitsTimeline, true);
  assert.ok(path.skillIds.includes("llm-apis-typescript"));
  assert.ok(path.skillIds.includes("react-chat-ui"));
  assert.ok(!path.skillIds.includes("python-core"));
  assert.ok(!path.skillIds.includes("llm-apis"));
  assert.ok(path.projectIds.includes("proj-work-feature"));
  // RAG and agents are phase 2: deferred and listed, never silently dropped.
  const deferred = path.trimmed.map((item) => item.id);
  assert.ok(deferred.includes("rag-pipeline"));
  assert.ok(deferred.includes("agent-frameworks"));
});

test("archetype D: experienced engineer choosing depth gets the full graph incl. theory", () => {
  const ratings = { python: "strong", apis: "strong", databases: "comfortable", cloud: "comfortable" };
  const depth = generatePath(profile({ experienceBand: "5+", ratings, depthPreference: "depth", timelineMonths: 12 }),
    SKILL_GRAPH, { startDate: START });
  const core = generatePath(profile({ experienceBand: "5+", ratings, timelineMonths: 12 }),
    SKILL_GRAPH, { startDate: START });
  assert.equal(depth.templateId, "deep-understanding");
  assert.ok(depth.skillIds.includes("maths-linear-algebra"));
  assert.ok(depth.skillIds.includes("fine-tuning-basics"));
  assert.ok(!core.skillIds.includes("maths-linear-algebra"));
  assert.ok(depth.totalHours > core.totalHours);
  // Skipping still applies in depth mode.
  assert.ok(!depth.skillIds.includes("python-core"));
});

test("archetype E: low-time switcher keeps foundations and gets an honest timeline", () => {
  const path = generatePath(
    profile({ experienceBand: "0-2", currentRole: "other", stack: [], timelineMonths: 12, weeklyHours: 3 }),
    SKILL_GRAPH,
    { startDate: START },
  );
  assert.equal(path.fitsTimeline, false);
  assert.ok(path.requiredWeeklyHours > 3);
  assert.ok(path.messages.some((message) => message.includes("Honest check")));
  for (const foundation of ["dev-environment", "git-github", "http-apis-basics", "sql-basics", "python-core"]) {
    assert.ok(path.skillIds.includes(foundation), foundation);
  }
  // Proof projects survive trimming.
  assert.ok(path.projectIds.length >= 2);
});

test("basic rating fast-tracks at 0.6x hours instead of skipping", () => {
  const none = generatePath(profile({ timelineMonths: 12 }), SKILL_GRAPH, { startDate: START });
  const basic = generatePath(profile({ timelineMonths: 12, ratings: { python: "basic" } }),
    SKILL_GRAPH, { startDate: START });
  assert.ok(basic.skillIds.includes("python-core"));
  assert.ok(basic.totalHours < none.totalHours);
});

test("trimming records reasons; extend strategy keeps everything and moves the date", () => {
  const tight = profile({ timelineMonths: 3, weeklyHours: 5 });
  const trimmed = generatePath(tight, SKILL_GRAPH, { startDate: START });
  assert.ok(trimmed.trimmed.length > 0);
  assert.ok(trimmed.trimmed.every((item) => item.reason.length > 0));
  const extended = generatePath(tight, SKILL_GRAPH, { startDate: START, overflowStrategy: "extend" });
  assert.equal(extended.trimmed.length, 0);
  assert.ok(extended.totalHours > trimmed.totalHours);
  assert.equal(extended.fitsTimeline, false);
});

test("generation is deterministic and weeks respect the weekly budget", () => {
  const input = profile({ ratings: { apis: "strong" } });
  const first = generatePath(input, SKILL_GRAPH, { startDate: START });
  const second = generatePath(input, SKILL_GRAPH, { startDate: START });
  assert.deepEqual(first, second);
  for (const week of first.weeks) {
    // Whole-item packing: near the weekly pace, unless one item alone
    // is larger than the cap (then it gets the week to itself).
    assert.ok(
      week.hours <= first.weeklyHours * 1.25 + 0.001 || week.items.length === 1,
      `week ${week.weekIndex} has ${week.hours}h`,
    );
  }
  assert.equal(first.weeks[0].startDate, START);
  assert.ok(first.estimatedEndDate > START);
});

test("prerequisites are never scheduled after their dependents", () => {
  const path = generatePath(profile({ depthPreference: "depth", timelineMonths: 12, weeklyHours: 12 }),
    SKILL_GRAPH, { startDate: START });
  const position = new Map(path.skillIds.map((id, index) => [id, index]));
  for (const skill of SKILLS) {
    if (!position.has(skill.id)) continue;
    for (const prerequisite of skill.prerequisites) {
      if (position.has(prerequisite)) {
        assert.ok(position.get(prerequisite) < position.get(skill.id), `${prerequisite} before ${skill.id}`);
      }
    }
  }
});

test("re-planning pins completed work and increments the version", () => {
  const original = generatePath(profile(), SKILL_GRAPH, { startDate: START });
  const completed = original.skillIds.slice(0, 3);
  const replanned = replanPath(original, completed, profile({ weeklyHours: 5 }), SKILL_GRAPH, "2027-02-01");
  assert.equal(replanned.version, original.version + 1);
  assert.equal(replanned.startDate, "2027-02-01");
  for (const id of completed) {
    assert.ok(replanned.completedSkillIds.includes(id));
    assert.ok(!replanned.skillIds.includes(id));
    assert.ok(!replanned.trimmed.some((item) => item.id === id));
  }
});

test("unknown goals and templates fail loudly with the known ids", () => {
  assert.throws(() => generatePath(profile({ goal: "nope" }), SKILL_GRAPH), /ai-engineer-job/);
  assert.throws(() => generatePath(profile({ templateId: "nope" }), SKILL_GRAPH), /Unknown template/);
});

test("the engine is domain-agnostic: a synthetic non-AI graph works unchanged", () => {
  const webGraph = {
    version: "test-1",
    phases: [
      { id: "web-basics", title: "Web basics", domain: "web-development" },
      { id: "web-apps", title: "Web apps", domain: "web-development" },
    ],
    skills: [
      {
        id: "html-css", title: "HTML & CSS", domain: "web-development", phase: "web-basics",
        difficulty: 1, estimatedHours: 10, prerequisites: [], goalTags: ["web-developer"],
        core: true, resources: [{ title: "MDN", url: "https://developer.mozilla.org/", kind: "docs", free: true }],
      },
      {
        id: "react-apps", title: "React apps", domain: "web-development", phase: "web-apps",
        difficulty: 2, estimatedHours: 20, prerequisites: ["html-css"], goalTags: ["web-developer"],
        core: true, resources: [{ title: "React docs", url: "https://react.dev/", kind: "docs", free: true }],
      },
      {
        id: "css-animations-depth", title: "CSS animations in depth", domain: "web-development", phase: "web-apps",
        difficulty: 3, estimatedHours: 8, prerequisites: ["html-css"], goalTags: ["web-developer"],
        core: false, optional: true,
        resources: [{ title: "MDN", url: "https://developer.mozilla.org/", kind: "docs", free: true }],
      },
    ],
    projects: [{
      id: "proj-portfolio", title: "Portfolio site", domain: "web-development", afterPhase: "web-apps",
      estimatedHours: 6, goalTags: ["web-developer"], core: true, scope: "Ship a portfolio.",
    }],
    goals: [{
      id: "web-developer", title: "Web developer", domain: "web-development", description: "Build for the web.",
      templates: [
        { id: "web-core", title: "Core", description: "Job-ready.", depth: "core" },
        { id: "web-depth", title: "Depth", description: "Everything.", depth: "depth" },
      ],
    }],
  };
  const core = generatePath(profile({ goal: "web-developer", timelineMonths: 3, weeklyHours: 5 }),
    webGraph, { startDate: START });
  assert.deepEqual(core.skillIds, ["html-css", "react-apps"]);
  assert.deepEqual(core.projectIds, ["proj-portfolio"]);
  const depth = generatePath(
    profile({ goal: "web-developer", timelineMonths: 3, weeklyHours: 5, depthPreference: "depth" }),
    webGraph, { startDate: START });
  assert.ok(depth.skillIds.includes("css-animations-depth"));
});

test("interview prep: experienced backend fits the sprint in ~6 weeks", () => {
  const path = generatePath(
    profile({
      experienceBand: "5+", currentRole: "backend", stack: ["python"],
      ratings: { python: "strong", apis: "strong", databases: "comfortable", cloud: "comfortable" },
      goal: "ai-interview-prep", timelineMonths: 1.5, weeklyHours: 8,
    }),
    SKILL_GRAPH, { startDate: START },
  );
  assert.equal(path.goalId, "ai-interview-prep");
  assert.equal(path.templateId, "interview-sprint");
  assert.equal(path.fitsTimeline, true);
  assert.ok(path.totalWeeks <= 6, `expected <=6 weeks, got ${path.totalWeeks} (${path.totalHours}h)`);
  for (const id of ["dsa-interview", "ml-llm-interview", "system-design-interview", "rag-evaluation", "tool-use-agents", "resume-linkedin"]) {
    assert.ok(path.skillIds.includes(id), id);
  }
  assert.ok(path.projectIds.includes("proj-llm-app"));
  // No foundations scheduled in a revision sprint.
  assert.ok(!path.skillIds.includes("python-core"));
  assert.ok(!path.skillIds.includes("dev-environment"));
  // No duplicates.
  assert.equal(new Set(path.skillIds).size, path.skillIds.length);
});

test("interview prep: fresher gets honest overflow, not a compressed fake sprint", () => {
  const path = generatePath(
    profile({
      experienceBand: "student", currentRole: "student", stack: [], ratings: {},
      goal: "ai-interview-prep", timelineMonths: 1.5, weeklyHours: 8,
    }),
    SKILL_GRAPH, { startDate: START },
  );
  assert.equal(path.fitsTimeline, false);
  assert.ok(path.requiredWeeklyHours > 8);
  assert.ok(path.messages.some((m) => m.includes("Honest check")));
  assert.ok(path.messages.some((m) => m.includes("full learning hours")));
});

test("interview prep: depth template is deeper and longer than the sprint", () => {
  const base = {
    experienceBand: "5+", currentRole: "backend", stack: ["python"],
    ratings: { python: "strong", apis: "strong" },
    goal: "ai-interview-prep", timelineMonths: 3, weeklyHours: 8,
  };
  const sprint = generatePath(profile(base), SKILL_GRAPH, { startDate: START });
  const depth = generatePath(profile({ ...base, depthPreference: "depth" }), SKILL_GRAPH, { startDate: START });
  assert.equal(depth.templateId, "interview-depth");
  assert.ok(depth.skillIds.includes("advanced-rag"));
  assert.ok(depth.skillIds.includes("agent-frameworks"));
  assert.ok(depth.totalHours > sprint.totalHours);
});

test("interview profile: big-tech vs AI-startup weighting differs, weak round gets more", () => {
  const base = {
    experienceBand: "5+", currentRole: "backend", stack: ["python"],
    ratings: { python: "strong", apis: "strong" },
    goal: "ai-interview-prep", timelineMonths: 1.38, weeklyHours: 8,
  };
  const bigTech = profile({ ...base, interview: {
    targetRole: "ai-engineer", companyType: "big-tech", weeksUntilInterview: 6,
    rounds: ["dsa", "system-design", "ml-llm-theory"], weakestRounds: ["dsa"],
  }});
  const aiStartup = profile({ ...base, interview: {
    targetRole: "genai", companyType: "ai-startup", weeksUntilInterview: 6,
    rounds: ["project-deep-dive", "ml-llm-theory"], weakestRounds: ["project-deep-dive"],
  }});
  // DSA: weak + big-tech heavy vs not-expected light at AI startup.
  assert.ok(interviewWeight(bigTech, "dsa-interview", SKILL_GRAPH) > 2);
  assert.ok(interviewWeight(aiStartup, "dsa-interview", SKILL_GRAPH) < 1);
  // Project deep-dive topics heavier for AI startup.
  assert.ok(interviewWeight(aiStartup, "tool-use-agents", SKILL_GRAPH) > interviewWeight(bigTech, "tool-use-agents", SKILL_GRAPH));
  const bigPath = generatePath(bigTech, SKILL_GRAPH, { startDate: START });
  const startupPath = generatePath(aiStartup, SKILL_GRAPH, { startDate: START });
  const hoursOf = (path, id) => path.weeks.flatMap((w) => w.items).filter((i) => i.id === id).reduce((a, i) => a + i.hours, 0);
  assert.ok(hoursOf(bigPath, "dsa-interview") > hoursOf(startupPath, "dsa-interview"));
  assert.ok(hoursOf(startupPath, "portfolio-projects") > hoursOf(bigPath, "portfolio-projects"));
  assert.ok(bigPath.messages.some((m) => m.includes("Personalised for ai engineer")));
  assert.equal(interviewCountdownWeeks(bigTech, "2027-01-18"), 4);
  assert.equal(interviewCountdownWeeks(profile(), START), null);
});

test("audit profile: senior backend does not start with tooling basics or lose core AI skills", () => {
  const path = generatePath(
    profile({
      experienceBand: "5+",
      stack: ["python", "postgres", "aws", "docker"],
      ratings: {
        python: "comfortable",
        apis: "strong",
        databases: "comfortable",
        cloud: "comfortable",
        "ml-basics": "none",
      },
      studyDays: [2, 4, 6],
    }),
    SKILL_GRAPH,
    { startDate: "2026-12-27" },
  );
  for (const basic of ["dev-environment", "git-github", "json-data-formats"]) {
    assert.ok(!path.skillIds.includes(basic), basic);
  }
  for (const core of ["fastapi-services", "embeddings", "vector-databases", "docker-deployment"]) {
    assert.ok(path.skillIds.includes(core), core);
  }
  assert.ok(path.weeks.every((week) => week.hours <= 10.001 || week.items.length === 1));
});

test("fresher still starts with foundations basics", () => {
  const path = generatePath(
    profile({ experienceBand: "student", currentRole: "student", stack: [], timelineMonths: 12 }),
    SKILL_GRAPH,
    { startDate: START },
  );
  for (const basic of ["dev-environment", "git-github", "json-data-formats"]) {
    assert.ok(path.skillIds.includes(basic), basic);
  }
});

test("audit regression: 166.8h at 5h/week is 34 weeks everywhere, Week 1 on a study day", () => {
  const auditProfile = profile({
    experienceBand: "5+",
    stack: ["python", "sql", "docker"],
    ratings: { python: "comfortable", apis: "strong", databases: "comfortable", cloud: "basic", "ml-basics": "basic" },
    weeklyHours: 5,
    studyDays: [1, 3, 6],
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
  });
  // 27 Dec 2026 is a Sunday; study days are Mon/Wed/Sat.
  const path = generatePath(auditProfile, SKILL_GRAPH, { startDate: "2026-12-27" });
  assert.equal(path.totalHours, 166.8);
  assert.equal(path.startDate, "2026-12-28"); // Monday, next study day
  assert.equal(path.totalWeeks, 34); // ceil(166.8 / 5), not packed-capacity 31
  assert.equal(path.weeks.length, 34);
  assert.ok(path.weeks.every((week) => week.hours <= 5));
  assert.equal(path.estimatedEndDate, "2027-08-18");
  const honest = path.messages.find((message) => message.startsWith("Honest check"));
  assert.ok(honest.includes("34 weeks"), honest);
  assert.ok(honest.includes("2027-08-18"), honest);
  // No week silently overloads: the 14h project slices across weeks.
  const projectSlices = path.weeks.flatMap((week) =>
    week.items.filter((item) => item.id === "proj-rag-docs"),
  );
  assert.ok(projectSlices.length > 1);
  assert.equal(
    Math.round(projectSlices.reduce((sum, item) => sum + item.hours, 0) * 10) / 10,
    14,
  );
});
