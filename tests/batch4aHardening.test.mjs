import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { classifyStorageKey } = require("../node_modules/.cache/devlearn-tests/lib/multiTab.js");
const { needsGraphRefresh } = require("../node_modules/.cache/devlearn-tests/lib/graphRefresh.js");
const { todayKey } = require("../node_modules/.cache/devlearn-tests/lib/date.js");
const { mayHaveSupabaseSession } = require("../node_modules/.cache/devlearn-tests/lib/supabase.js");
const { resolveWorkspacePage, PAGE_LABELS, documentTitleForPage } =
  require("../node_modules/.cache/devlearn-tests/lib/navigation.js");
const { buildProfile, answersFromProfile } =
  require("../node_modules/.cache/devlearn-tests/lib/learnerPathStorage.js");
const { generatePath, replanPath } =
  require("../node_modules/.cache/devlearn-tests/lib/pathEngine.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");

test("multi-tab: legacy and core keys classify, unrelated keys ignored", () => {
  assert.equal(classifyStorageKey("devlearn-notes"), "legacy");
  assert.equal(classifyStorageKey("devlearn-weeks-unified-v1"), "legacy");
  assert.equal(classifyStorageKey("devlearn.path.v1"), "core");
  assert.equal(classifyStorageKey("devlearn.skillCompletions.v1"), "core");
  assert.equal(classifyStorageKey("devlearn-theme"), null);
  assert.equal(classifyStorageKey(null), null);
});

test("graph refresh only when saved version differs from current", () => {
  assert.equal(needsGraphRefresh({ graphVersion: "0.0.9" }, "0.1.0"), true);
  assert.equal(needsGraphRefresh({ graphVersion: "0.1.0" }, "0.1.0"), false);
  assert.equal(needsGraphRefresh(null, "0.1.0"), false);
  assert.equal(needsGraphRefresh({}, "0.1.0"), false);
});

test("todayKey is the local calendar day, not UTC (IST midnight bug)", () => {
  // 00:30 local on 28 Dec must read as 28 Dec in every timezone;
  // the old UTC derivation read 27 Dec in IST until 05:30.
  assert.equal(todayKey(new Date(2026, 11, 28, 0, 30)), "2026-12-28");
  assert.equal(todayKey(new Date(2026, 11, 27, 23, 30)), "2026-12-27");
});

test("unknown routes resolve to a labelled not-found page", () => {
  assert.equal(resolveWorkspacePage("/this-page-does-not-exist"), "not-found");
  assert.equal(PAGE_LABELS["not-found"], "Page not found");
  assert.equal(documentTitleForPage("not-found"), "Page not found · DevLearner");
});

test("pure guests skip the Supabase chunk; sessions/callbacks load it", () => {
  const empty = { length: 0, key: () => null };
  const withToken = {
    length: 1,
    key: (i) => (i === 0 ? "sb-example-auth-token" : null),
  };
  assert.equal(mayHaveSupabaseSession(empty, "", ""), false);
  assert.equal(mayHaveSupabaseSession(withToken, "", ""), true);
  assert.equal(mayHaveSupabaseSession(empty, "?code=abc", ""), true);
  assert.equal(mayHaveSupabaseSession(empty, "", "#access_token=x"), true);
  assert.equal(mayHaveSupabaseSession(null, "", ""), false);
});

test("adjust answers preserves createdAt and pins completed work", () => {
  const answers = {
    step: 5, goal: "ai-engineer-job", experienceBand: "5+", currentRole: "backend",
    stack: ["python", "sql", "docker"],
    ratings: { python: "comfortable", apis: "strong", databases: "comfortable", cloud: "basic", "ml-basics": "basic" },
    timelineMonths: 6, weeklyHours: 5, studyDays: [1, 3, 6],
    depthPreference: "core", learningStyle: "projects",
    interviewTargetRole: "", interviewCompanyType: "", interviewWeeks: 4,
    interviewRounds: [], interviewWeakestRounds: [],
  };
  const createdAt = "2026-12-01T00:00:00.000Z";
  const profile = buildProfile(answers, createdAt);
  const path = generatePath(profile, SKILL_GRAPH, { startDate: "2026-12-01" });
  const completedId = path.skillIds[0];
  // Adjust: change pace, rebuild like MyPathPage does.
  const adjustedAnswers = { ...answersFromProfile(profile), weeklyHours: 8 };
  const built = buildProfile(adjustedAnswers, "2026-12-27T00:00:00.000Z");
  const adjustedProfile = { ...built, createdAt: profile.createdAt };
  const replanned = replanPath(path, [completedId], adjustedProfile, SKILL_GRAPH, "2026-12-27");
  assert.equal(adjustedProfile.createdAt, createdAt);
  assert.equal(adjustedProfile.weeklyHours, 8);
  assert.ok(replanned.completedSkillIds.includes(completedId));
  const scheduled = replanned.weeks.flatMap((w) => w.items.map((i) => i.skillId));
  assert.ok(!scheduled.includes(completedId), "completed skill must not be rescheduled");
});

test("service worker waits for user reload instead of skipWaiting on install", () => {
  const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(sw, /SKIP_WAITING/);
  assert.match(sw, /devlearn-shell-v3/);
  const installBlock = sw.slice(sw.indexOf('"install"'), sw.indexOf('"message"'));
  assert.ok(!installBlock.includes("self.skipWaiting"), "install must not skipWaiting");
});

test("fonts are self-hosted: no Google Fonts request anywhere", () => {
  const styles = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(styles, /@import\s+url\(['"]?https?:\/\//, "no external CSS import (fonts are self-hosted)");
  assert.match(main, /@fontsource\/dm-sans\/latin-400\.css/);
  assert.match(main, /@fontsource\/manrope\/latin-800\.css/);
});

test("service worker first install does not reload the page", () => {
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  // The reload-on-controllerchange is only for the update flow: it must
  // be gated on a previous controller existing, otherwise the first
  // install (clients.claim in sw.js) reloads the page mid-visit and
  // races e2e navigations (release PR #84 flaky failure).
  assert.match(main, /const hadController = Boolean\(navigator\.serviceWorker\.controller\)/);
  assert.match(main, /if \(!hadController \|\| reloading\) return;/);
});

test("service worker registration failure logs a warning, not an error", () => {
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  // Crawler renderers (Google's live test) and private browsing reject
  // registration; the app works without the worker, so the catch must
  // stay a quiet console.warn rather than a console.error.
  assert.match(main, /console\.warn\("DevLearner service worker registration failed:"/);
  assert.doesNotMatch(main, /console\.error\("DevLearner service worker registration failed:"/);
});

test("index.html declares standard and Apple web-app-capable meta tags", () => {
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  // The standard tag silences Chrome's deprecation warning; the Apple
  // tag stays because iOS Safari still reads it. Prerendered pages are
  // derived from this shell, so this covers every route.
  assert.match(index, /<meta name="mobile-web-app-capable" content="yes" \/>/);
  assert.match(index, /<meta name="apple-mobile-web-app-capable" content="yes" \/>/);
});
