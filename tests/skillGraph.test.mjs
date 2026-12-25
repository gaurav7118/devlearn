import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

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

test("both v1 goals are defined as data with core and depth templates", () => {
  assert.deepEqual(
    GOAL_DEFINITIONS.map((goal) => goal.id),
    ["ai-engineer-job", "genai-at-work"],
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
