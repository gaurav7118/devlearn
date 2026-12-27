import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { VOLATILE_SKILLS } from "../scripts/resource-freshness.config.mjs";

const require = createRequire(import.meta.url);
const { SKILL_GRAPH, SKILLS, PROJECTS, GOAL_DEFINITIONS, GRAPH_VERSION } =
  require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");
const { validateGraph } = require("../node_modules/.cache/devlearn-tests/lib/pathEngine.js");

test("the skill graph is structurally valid", () => {
  assert.deepEqual(validateGraph(SKILL_GRAPH), []);
});

test("skill ids are unique, stable kebab-case, with hours and free resources", () => {
  const ids = SKILLS.map((skill) => skill.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const skill of SKILLS) {
    assert.match(skill.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(skill.estimatedHours > 0, skill.id);
    assert.ok(skill.resources.length >= 2, skill.id);
    assert.ok(skill.resources.every((resource) => resource.free), skill.id);
    assert.equal(skill.domain, "ai-engineering");
  }
  assert.ok(GRAPH_VERSION.length > 0);
});

test("all goals are defined as data with core and depth templates", () => {
  assert.deepEqual(
    GOAL_DEFINITIONS.map((goal) => goal.id),
    ["ai-engineer-job", "genai-at-work", "ai-interview-prep"],
  );
  for (const goal of GOAL_DEFINITIONS) {
    const depths = goal.templates.map((template) => template.depth).sort();
    assert.deepEqual(depths, ["core", "depth"], goal.id);
    assert.ok(SKILLS.some((skill) => skill.goalTags.includes(goal.id)), goal.id);
  }
});

test("job-ready core is a strict subset of the full graph, depth adds theory", () => {
  const core = SKILLS.filter((skill) => skill.core);
  assert.ok(core.length > 0 && core.length < SKILLS.length);
  const depthOnly = SKILLS.filter((skill) => !skill.core).map((skill) => skill.id);
  // Lean ML core: intuition/PyTorch basics are core, derivations are depth.
  assert.ok(core.some((skill) => skill.id === "pytorch-basics"));
  assert.ok(core.some((skill) => skill.id === "transformers-intuition"));
  assert.ok(depthOnly.includes("maths-linear-algebra"));
  assert.ok(depthOnly.includes("fine-tuning-basics"));
  assert.ok(depthOnly.includes("dsa-interview"));
});

test("every project lands after a real phase and serves a known goal", () => {
  const phaseIds = new Set(SKILL_GRAPH.phases.map((phase) => phase.id));
  const goalIds = new Set(GOAL_DEFINITIONS.map((goal) => goal.id));
  for (const project of PROJECTS) {
    assert.ok(phaseIds.has(project.afterPhase), project.id);
    assert.ok(project.goalTags.every((goal) => goalIds.has(goal)), project.id);
    assert.ok(project.estimatedHours > 0, project.id);
  }
});

test("no duplicate resource URLs across skills unless explicitly shared", () => {
  const byUrl = new Map();
  for (const skill of SKILLS) {
    for (const resource of skill.resources) {
      const list = byUrl.get(resource.url) ?? [];
      list.push({ skillId: skill.id, shared: resource.shared === true });
      byUrl.set(resource.url, list);
    }
  }
  for (const [url, occurrences] of byUrl) {
    if (occurrences.length > 1) {
      assert.ok(
        occurrences.every((occurrence) => occurrence.shared),
        `duplicate resource ${url} in ${occurrences.map((o) => o.skillId).join(", ")} must be marked shared`,
      );
    }
  }
  // Skill titles are unique (no overlapping duplicate skills).
  const titles = SKILLS.map((skill) => skill.title.toLowerCase());
  assert.equal(new Set(titles).size, titles.length);
});

test("every proof project carries a full brief", () => {
  assert.equal(PROJECTS.length, 7);
  for (const project of PROJECTS) {
    assert.ok(project.brief, project.id);
    assert.ok(project.brief.whatToBuild.length > 40, project.id);
    assert.ok(project.brief.exampleIdeas.length >= 2, project.id);
    assert.ok(project.brief.mustHaves.length >= 4, project.id);
    assert.ok(project.brief.stretchGoals.length >= 1, project.id);
    assert.ok(project.brief.definitionOfDone.length >= 1, project.id);
  }
});

test("video curation: most skills have a free video, levels are valid", () => {
  const withVideo = SKILLS.filter((skill) =>
    skill.resources.some((resource) => resource.kind === "video"),
  );
  assert.ok(withVideo.length >= 65, `${withVideo.length} skills with video`);
  for (const skill of SKILLS) {
    for (const resource of skill.resources) {
      if (resource.level !== undefined) {
        assert.ok(["basics", "core", "deep"].includes(resource.level), skill.id);
      }
      if (resource.kind === "video") assert.ok(resource.hours > 0, skill.id);
    }
  }
  // No-pick skills stay video-free rather than forcing a weak pick;
  // react-chat-ui keeps docs primary (Pocock video lives on llm-apis-typescript).
  for (const id of ["notebooks-colab", "data-privacy-compliance", "resume-linkedin", "react-chat-ui"]) {
    const skill = SKILLS.find((item) => item.id === id);
    assert.ok(skill && !skill.resources.some((r) => r.kind === "video"), id);
  }
});

test("resource freshness: videos carry year + last-checked, volatile topics stay current", () => {
  // Fast-moving topics (LLM APIs, agents, frameworks, tools, cloud, job
  // market): a stale video here teaches dead APIs/UIs and loses learner
  // trust, so every video on these skills must be from 2024 or later.
  // Evergreen topics (Git, HTTP, SQL, maths, regex, CS fundamentals) are
  // deliberately absent — older is fine there if still accurate/best.
  // VOLATILE_SKILLS: shared with the monthly checker via
  // scripts/resource-freshness.config.mjs (single source of truth).
  for (const skill of SKILLS) {
    for (const resource of skill.resources) {
      if (resource.kind !== "video") continue;
      assert.match(resource.lastChecked ?? "", /^\d{4}-\d{2}$/,
        `${skill.id}: ${resource.title} needs lastChecked`);
      // Ongoing channel hubs have no single publish year; everything else does.
      const isOngoingHub = new URL(resource.url).pathname.startsWith("/@");
      if (!isOngoingHub) {
        assert.ok(Number.isInteger(resource.publishedYear),
          `${skill.id}: ${resource.title} needs publishedYear`);
      }
      if (VOLATILE_SKILLS.has(skill.id)) {
        assert.ok(resource.publishedYear >= 2024,
          `${skill.id}: ${resource.title} (${resource.publishedYear}) is stale for a fast-moving topic`);
      }
    }
  }
});

test("interview sprint and depth skills carry descriptive interview briefs", () => {
  const goal = GOAL_DEFINITIONS.find((item) => item.id === "ai-interview-prep");
  const byId = new Map(SKILLS.map((skill) => [skill.id, skill]));
  for (const template of goal.templates) {
    for (const skillId of template.includeSkillIds) {
      const brief = byId.get(skillId)?.interviewBrief;
      assert.ok(brief, `${template.id}: ${skillId} missing interviewBrief`);
      assert.ok(brief.asked.length > 20, skillId);
      assert.ok(brief.exampleQuestions.length >= 4, skillId);
      assert.ok(brief.answerFramework.length >= 3, skillId);
      assert.ok(brief.mustKnow.length >= 3, skillId);
      assert.ok(brief.traps.length >= 2, skillId);
      assert.ok(brief.practiceChecklist.length >= 3, skillId);
      assert.ok(brief.selfValidation.length > 10, skillId);
    }
  }
});

test("curation caps: at most 4 resources per skill, no provider dominates primaries", () => {
  for (const skill of SKILLS) {
    assert.ok(skill.resources.length <= 4, `${skill.id} has ${skill.resources.length} resources`);
  }
  // First-listed resource is the default primary before level/style
  // ordering. Provider is parsed from the "(Creator)" title convention;
  // docs/other titles without a creator count individually by title host.
  const counts = new Map();
  for (const skill of SKILLS) {
    const first = skill.resources[0];
    const match = first.title.match(/\(([^()]+)\)(?: —|$)/);
    const provider = (match ? match[1] : first.title).replace(/\.org$/, "").toLowerCase();
    counts.set(provider, (counts.get(provider) ?? 0) + 1);
  }
  const [topProvider, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  assert.ok(
    topCount / SKILLS.length <= 1 / 3,
    `${topProvider} is first-listed on ${topCount}/${SKILLS.length} skills (>1/3)`,
  );
});
