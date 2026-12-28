import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { PERSONA_ROUTES, buildSamplePlan } =
  require("../node_modules/.cache/devlearn-tests/lib/samplePlan.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");
const { resolveWorkspacePage, PERSONA_PAGE_IDS, isPersonaPage } =
  require("../node_modules/.cache/devlearn-tests/lib/navigation.js");

const NOW = "2027-01-04T00:00:00.000Z";
const plans = PERSONA_ROUTES.map((route) => ({
  route,
  plan: buildSamplePlan(SKILL_GRAPH, NOW, route),
}));

test("persona routes: unique paths, titles and headings", () => {
  assert.equal(PERSONA_ROUTES.length, 5);
  for (const key of ["id", "path", "title", "heading"]) {
    assert.equal(new Set(PERSONA_ROUTES.map((route) => route[key])).size, 5, key);
  }
  // Existing example route keeps its canonical path.
  assert.equal(PERSONA_ROUTES[0].path, "/sample-route");
});

test("persona routes: navigation resolves every persona page", () => {
  assert.deepEqual(
    [...PERSONA_PAGE_IDS].sort(),
    PERSONA_ROUTES.map((route) => route.id).sort(),
  );
  for (const route of PERSONA_ROUTES) {
    assert.equal(resolveWorkspacePage(route.path), route.id, route.path);
    assert.ok(isPersonaPage(route.id), route.id);
  }
});

test("persona routes: sitemap lists every persona page, no personal pages", () => {
  const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  assert.ok(!sitemap.includes("/mypath"));
  for (const route of PERSONA_ROUTES) {
    assert.ok(sitemap.includes(`https://devlearner.co.in${route.path}<`), route.path);
  }
});

test("persona plans: real engine maths, internally consistent", () => {
  for (const { route, plan } of plans) {
    const { path, profile } = plan;
    assert.ok(path.skillIds.length > 0, route.id);
    assert.ok(path.projectIds.length > 0, route.id);
    assert.ok(path.totalHours > 0 && path.totalWeeks > 0, route.id);
    // Weeks must cover the hours at the stated weekly pace (allowing
    // the engine's rounding), never promise more than the pace allows.
    assert.ok(
      path.totalWeeks >= Math.floor(path.totalHours / profile.weeklyHours),
      `${route.id}: ${path.totalHours}h in ${path.totalWeeks}w at ${profile.weeklyHours}h/week`,
    );
    assert.equal(plan.projectTitles.length, path.projectIds.length, route.id);
    assert.equal(plan.skippedTitles.length, path.skipped.length, route.id);
    assert.ok(plan.firstWeeks.length > 0, route.id);
    for (const week of plan.firstWeeks) {
      assert.ok(week.hours <= profile.weeklyHours + 0.01, `${route.id} week ${week.displayWeek}`);
    }
  }
});

test("persona plans: each persona gets a genuinely different route", () => {
  const signatures = plans.map(({ plan }) => plan.path.skillIds.join(","));
  assert.equal(new Set(signatures).size, plans.length);
  const byId = Object.fromEntries(plans.map(({ route, plan }) => [route.id, plan]));
  // Fresher starts from foundations and skips nothing.
  const fresher = byId["ai-engineer-roadmap-for-freshers"];
  assert.ok(fresher.path.skillIds.includes("python-core"));
  assert.equal(fresher.path.skipped.length, 0);
  // GenAI-at-work and interview prep use their own goals/templates.
  assert.equal(byId["genai-at-work-roadmap"].profile.goal, "genai-at-work");
  const interview = byId["ai-engineer-interview-prep-roadmap"];
  assert.equal(interview.profile.goal, "ai-interview-prep");
  assert.ok(interview.path.skillIds.includes("dsa-interview"));
  assert.ok(interview.path.totalWeeks < fresher.path.totalWeeks);
});
