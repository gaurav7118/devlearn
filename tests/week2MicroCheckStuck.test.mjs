import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  deriveMicroCheckPrompts,
  deriveStuckOptions,
  overallMicroCheckRating,
  parseMicroCheckResults,
  recordMicroCheckResult,
  revisitSuggestions,
} = require("../node_modules/.cache/devlearn-tests/lib/microCheck.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const microCheckCard = read("../src/components/MicroCheckCard.tsx");
const stuckStep = read("../src/components/StuckStep.tsx");
const today = read("../src/components/CustomPathToday.tsx");
const myPath = read("../src/pages/MyPathPage.tsx");
const analytics = read("../src/lib/analytics.ts");
const legal = read("../src/data/legalContent.ts");
const styles = read("../src/styles.css");

const skill = (id, title, resources = []) => ({
  id,
  title,
  domain: "test",
  phase: "phase-a",
  difficulty: 1,
  estimatedHours: 2,
  prerequisites: [],
  goalTags: ["goal"],
  core: true,
  resources,
});

const resource = (title, level) => ({
  title,
  url: `https://example.com/${title.replace(/\s+/g, "-").toLowerCase()}`,
  kind: "video",
  free: true,
  hours: 1,
  ...(level ? { level } : {}),
});

test("micro-check prompts: three explain-it-back prompts spread across phase skills", () => {
  const skills = [
    skill("a", "Alpha"),
    skill("b", "Beta"),
    skill("c", "Gamma"),
    skill("d", "Delta"),
    skill("e", "Epsilon"),
  ];
  const prompts = deriveMicroCheckPrompts(skills);
  assert.equal(prompts.length, 3);
  assert.deepEqual(prompts.map((p) => p.skillId), ["a", "c", "e"]);
  for (const prompt of prompts) {
    assert.match(prompt.prompt, new RegExp(prompt.skillTitle));
  }
  // Explain-it-back framing, never a fabricated quiz with an answer key.
  assert.match(prompts[0].prompt, /Explain .* in your own words/);
});

test("micro-check prompts: small phases still get three prompts, empty phase gets none", () => {
  const one = deriveMicroCheckPrompts([skill("a", "Alpha")]);
  assert.equal(one.length, 3);
  assert.ok(one.every((p) => p.skillId === "a"));
  assert.equal(new Set(one.map((p) => p.prompt)).size, 3);
  assert.deepEqual(deriveMicroCheckPrompts([]), []);
});

test("micro-check prompts exist for every real phase in the graph", () => {
  for (const phase of SKILL_GRAPH.phases) {
    const phaseSkills = SKILL_GRAPH.skills.filter((item) => item.phase === phase.id);
    if (phaseSkills.length === 0) continue;
    const prompts = deriveMicroCheckPrompts(phaseSkills);
    assert.equal(prompts.length, 3, phase.id);
    for (const prompt of prompts) {
      assert.ok(phaseSkills.some((item) => item.id === prompt.skillId), phase.id);
    }
  }
});

test("overall rating: weakest prompt decides, got-it only when all got it", () => {
  assert.equal(overallMicroCheckRating(["got-it", "got-it", "got-it"]), "got-it");
  assert.equal(overallMicroCheckRating(["got-it", "shaky", "got-it"]), "shaky");
  assert.equal(overallMicroCheckRating(["shaky", "revisit", "got-it"]), "revisit");
});

test("revisit suggestions: exact shaky/revisit skills with basics resource first", () => {
  const skills = [
    skill("a", "Alpha", [resource("Alpha deep dive", "deep"), resource("Alpha basics", "basics")]),
    skill("b", "Beta", [resource("Beta core", "core")]),
    skill("c", "Gamma", [resource("Gamma basics", "basics")]),
  ];
  const prompts = deriveMicroCheckPrompts(skills);
  const suggestions = revisitSuggestions(prompts, ["got-it", "shaky", "revisit"], skills);
  assert.deepEqual(suggestions.map((s) => s.skill.id), ["b", "c"]);
  assert.equal(suggestions[0].resource.title, "Beta core");
  assert.equal(suggestions[1].resource.title, "Gamma basics");
  // All got-it: no revisit homework is invented.
  assert.deepEqual(
    revisitSuggestions(prompts, ["got-it", "got-it", "got-it"], skills),
    [],
  );
  // Basics refresher wins over a deep resource listed first.
  const alphaOnly = revisitSuggestions(prompts, ["revisit", "got-it", "got-it"], skills);
  assert.equal(alphaOnly[0].resource.title, "Alpha basics");
});

test("micro-check results: record, retake replaces ratings and counts attempts", () => {
  const first = recordMicroCheckResult(
    {},
    "rag",
    [
      { skillId: "a", rating: "got-it" },
      { skillId: "b", rating: "shaky" },
      { skillId: "c", rating: "got-it" },
    ],
    "2027-01-05T10:00:00.000Z",
  );
  assert.equal(first.rag.overall, "shaky");
  assert.equal(first.rag.attempts, 1);
  const retake = recordMicroCheckResult(
    first,
    "rag",
    [
      { skillId: "a", rating: "got-it" },
      { skillId: "b", rating: "got-it" },
      { skillId: "c", rating: "got-it" },
    ],
    "2027-01-06T10:00:00.000Z",
  );
  assert.equal(retake.rag.overall, "got-it");
  assert.equal(retake.rag.attempts, 2);
  assert.equal(retake.rag.completedAt, "2027-01-06T10:00:00.000Z");
  // Recording a check never touches other phases' results.
  assert.deepEqual(Object.keys(retake), ["rag"]);
});

test("micro-check results: parse drops malformed entries, keeps valid ones", () => {
  assert.deepEqual(parseMicroCheckResults(null), {});
  assert.deepEqual(parseMicroCheckResults("not json"), {});
  const parsed = parseMicroCheckResults(
    JSON.stringify({
      rag: {
        ratings: { a: "shaky", b: "bogus" },
        overall: "shaky",
        completedAt: "2027-01-05T10:00:00.000Z",
        attempts: 2,
      },
      broken: { overall: "nope", completedAt: "2027-01-05T10:00:00.000Z" },
    }),
  );
  assert.deepEqual(Object.keys(parsed), ["rag"]);
  assert.deepEqual(parsed.rag.ratings, { a: "shaky" });
  assert.equal(parsed.rag.attempts, 2);
});

test("stuck options: 15-minute slice and tiny build always, refresher only when data supports it", () => {
  const withBasics = skill("a", "Alpha", [
    resource("Alpha core", "core"),
    resource("Alpha basics", "basics"),
  ]);
  const options = deriveStuckOptions({
    skill: withBasics,
    resource: withBasics.resources[0],
  });
  assert.deepEqual(options.map((o) => o.kind), ["slice", "refresher", "tiny-build"]);
  assert.equal(options[0].minutes, 15);
  assert.match(options[0].detail, /15 minutes/);
  assert.equal(options[1].resource.title, "Alpha basics");
  assert.ok(options.every((o) => o.minutes > 0 && o.minutes <= 20));

  const noBasics = skill("b", "Beta", [resource("Beta core", "core")]);
  assert.deepEqual(
    deriveStuckOptions({ skill: noBasics, resource: noBasics.resources[0] }).map((o) => o.kind),
    ["slice", "tiny-build"],
  );

  // The recommended resource already being basics must not offer itself
  // again as the "alternative".
  const basicsPrimary = deriveStuckOptions({
    skill: withBasics,
    resource: withBasics.resources[1],
  });
  assert.ok(!basicsPrimary.some((o) => o.kind === "refresher"));

  // No resource at all still yields honest smaller steps, no AI claim.
  const bare = deriveStuckOptions({ skill: skill("c", "Gamma") });
  assert.equal(bare.length, 2);
  for (const option of [...options, ...bare]) {
    assert.doesNotMatch(`${option.title} ${option.detail}`, /\bAI tutor\b|\bask AI\b/i);
  }
});

test("micro-check and stuck never block progress (surface pins)", () => {
  // Accessible at phase completion (Today prompt) and from the phase list.
  assert.match(today, /Phase complete: \{uncheckedCompletePhase\.title\}/);
  assert.match(today, /<MicroCheckCard/);
  assert.match(today, /<StuckStep skill=\{item\.skill\}/);
  assert.match(myPath, /<MicroCheckCard/);
  // No guilt/shame copy; the non-blocking promise is stated in the UI.
  assert.match(microCheckCard, /never blocks your route/);
  assert.match(microCheckCard, /Retake check/);
  assert.match(microCheckCard, /aria-pressed=/);
  assert.doesNotMatch(microCheckCard, /fail|behind|shame/i);
  // Stuck dismisses back to the unchanged plan.
  assert.match(stuckStep, /Back to my plan/);
  assert.match(stuckStep, /aria-expanded=\{open\}/);
  // Neither surface writes skill/project completions or re-plans.
  for (const source of [microCheckCard, stuckStep]) {
    assert.doesNotMatch(source, /saveSkillCompletions|saveProjectCompletions|replanPath|setSkillState/);
  }
});

test("plausible events follow the funnel pattern and privacy copy names them", () => {
  assert.match(analytics, /"micro_check_completed"/);
  assert.match(analytics, /"stuck_used"/);
  assert.match(microCheckCard, /trackMicroCheckCompleted\(/);
  assert.match(stuckStep, /trackStuckUsed\(\)/);
  assert.match(legal, /phase micro-check completed \(with only the overall self-rating/);
  assert.match(legal, /I'm stuck\\?" smaller-step helper used/);
  assert.match(legal, /phase micro-check results \(kept on this device only/);
});

test("micro-check layout: phase-row CSS cannot leak into nested prompt items", () => {
  // Regression (30 Dec 2026): ".mypath-phases li" also matched the
  // prompt/revisit <li>s nested inside a phase row, forcing prompts
  // into the row's 28px number column. Phase rows are direct children.
  assert.match(styles, /\.mypath-phases>li\{display:grid;grid-template-columns:28px/);
  assert.doesNotMatch(styles, /\.mypath-phases li[\s{.:]/);
  assert.match(styles, /\.micro-check\{grid-column:1\/-1;width:100%;min-width:0\}/);
  assert.match(styles, /\.micro-check-prompts>li,\.micro-check-revisit>li\{display:block;min-width:0\}/);
});
