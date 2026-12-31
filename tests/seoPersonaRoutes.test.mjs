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
  assert.equal(PERSONA_ROUTES.length, 7);
  for (const key of ["id", "path", "title", "heading"]) {
    assert.equal(new Set(PERSONA_ROUTES.map((route) => route[key])).size, 7, key);
  }
  // Existing example route keeps its canonical path.
  assert.equal(PERSONA_ROUTES[0].path, "/sample-route");
});

test("seo phase 1: backend identity and frontend differentiation", () => {
  const byId = Object.fromEntries(PERSONA_ROUTES.map((route) => [route.id, route]));
  // /sample-route keeps its indexed URL but names the backend search.
  assert.match(byId["sample-route"].title, /^Backend developer to AI Engineer roadmap/);
  assert.equal(byId["sample-route"].heading, "Backend developer to AI Engineer roadmap");
  // The two frontend pages target different searches, not each other.
  const global = byId["frontend-developer-to-ai-engineer-roadmap"];
  const india = byId["frontend-to-ai-engineer-roadmap-india"];
  assert.doesNotMatch(global.title + global.heading, /India|Hindi/i);
  assert.match(india.title, /India/);
  assert.match(india.heading, /India/);
  assert.match(india.description, /Hindi|Hinglish/);
});

test("seo phase 1: every sitemap URL uses the trailing-slash form Google indexes", () => {
  const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 11);
  for (const loc of locs) assert.ok(loc.endsWith("/"), loc);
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
    assert.ok(sitemap.includes(`https://devlearner.co.in${route.path}/<`), route.path);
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

test("long-tail SEO pages: pace table is engine-derived and honest", () => {
  const byId = Object.fromEntries(plans.map(({ route, plan }) => [route.id, plan]));
  for (const id of [
    "ai-engineer-roadmap-for-working-developers",
    "frontend-to-ai-engineer-roadmap-india",
  ]) {
    const plan = byId[id];
    assert.ok(plan, id);
    assert.deepEqual(plan.paceVariants.map((v) => v.weeklyHours), [3, 5, 8], id);
    // The 5 hrs/week row is exactly the page's own example route.
    const five = plan.paceVariants[1];
    assert.equal(five.totalWeeks, plan.path.totalWeeks, id);
    assert.equal(five.totalHours, plan.path.totalHours, id);
    assert.equal(five.skillCount, plan.path.skillIds.length, id);
    // More weekly time never means more weeks.
    assert.ok(plan.paceVariants[0].totalWeeks > five.totalWeeks, id);
    assert.ok(plan.paceVariants[2].totalWeeks < five.totalWeeks, id);
    // Sections exist, carry the pace bullets, and make no job promise.
    const text = plan.seoSections
      .flatMap((section) => [section.heading, ...section.paragraphs, ...section.bullets])
      .join("\n");
    assert.match(text, /3 hrs\/week: \d+ weeks/, id);
    assert.match(text, /8 hrs\/week: \d+ weeks/, id);
    assert.doesNotMatch(text, /guarantee|job-ready in \d+ days/i, id);
  }
  const working = byId["ai-engineer-roadmap-for-working-developers"];
  const workingText = working.seoSections
    .flatMap((section) => [...section.paragraphs, ...section.bullets])
    .join("\n");
  assert.match(workingText, /A route that knows where you're starting from/);
  assert.ok(working.path.skipped.length > 0, "working dev skips known skills");
  const india = byId["frontend-to-ai-engineer-roadmap-india"];
  const indiaText = india.seoSections
    .flatMap((section) => [...section.paragraphs, ...section.bullets])
    .join("\n");
  assert.match(indiaText, /Hindi|Hinglish/);
  assert.match(indiaText, /Indian creators/);
  // Plain example routes carry no pace table or SEO sections.
  assert.deepEqual(byId["sample-route"].paceVariants, []);
  assert.deepEqual(byId["sample-route"].seoSections, []);
});

test("seo phase 1 step 2: unique intro and FAQ per persona page", () => {
  const intros = [];
  const questions = [];
  for (const route of PERSONA_ROUTES) {
    assert.ok(route.intro.length >= 2 && route.intro.length <= 3, route.id);
    assert.ok(route.faqs.length >= 4 && route.faqs.length <= 5, route.id);
    for (const paragraph of route.intro) {
      assert.ok(paragraph.length > 120, `${route.id} intro too thin`);
      intros.push(paragraph);
    }
    for (const faq of route.faqs) {
      assert.ok(faq.question.endsWith("?"), faq.question);
      assert.ok(faq.answer.length > 80, faq.question);
      questions.push(faq.question);
    }
    const text = [...route.intro, ...route.faqs.flatMap((f) => [f.question, f.answer])].join("\n");
    // Copy-trust rules: no limit phrasing a stranger could misread,
    // no job promises, no hand-written week counts.
    assert.doesNotMatch(text, /no ai limit|guarantee|job-ready in \d+/i, route.id);
    assert.match(text, /free/i, route.id);
  }
  // No duplicate boilerplate across pages.
  assert.equal(new Set(intros).size, intros.length);
  assert.equal(new Set(questions).size, questions.length);
});

test("seo phase 1 step 2: prerender emits intro, FAQ and matching JSON-LD", () => {
  const prerender = readFileSync(new URL("../scripts/prerender.mjs", import.meta.url), "utf8");
  assert.match(prerender, /persona\.intro/);
  assert.match(prerender, /Common questions/);
  assert.match(prerender, /FAQPage/);
  assert.match(prerender, /acceptedAnswer/);
});
