import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { buildSamplePlan } = require("../node_modules/.cache/devlearn-tests/lib/samplePlan.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");
const {
  START_FRESH_ROUTE_KEY,
  requestFreshRoute,
  consumeFreshRouteRequest,
} = require("../node_modules/.cache/devlearn-tests/lib/navigation.js");

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("../src/styles.css");
const demo = read("../src/components/DifferenceDemo.tsx");
const today = read("../src/components/CustomPathToday.tsx");
const sampleCard = read("../src/components/SamplePlanCard.tsx");

// The demo must show the real engine's example numbers, so a graph
// change that moves them fails here instead of silently lying.
test("example route numbers behind the difference demo", () => {
  const sample = buildSamplePlan(SKILL_GRAPH, "2027-01-04T00:00:00.000Z");
  assert.equal(sample.path.totalWeeks, 34);
  assert.equal(sample.path.totalHours, 166.8);
  assert.equal(sample.path.skillIds.length, 30);
  assert.equal(sample.path.skipped.length, 8);
  assert.equal(sample.phaseTitles.length, 7);
  assert.equal(sample.profile.weeklyHours, 5);
});

test("difference demo derives numbers and carries the reliability line", () => {
  assert.match(demo, /buildSamplePlan\(SKILL_GRAPH/);
  assert.match(demo, /Generic roadmap: \{GENERIC_BOXES\} boxes, same for everyone/);
  assert.match(demo, /A route that knows where you're starting from/);
  assert.match(demo, /What if I miss a week\?/);
  assert.match(demo, /aria-pressed=\{view === "generic"\}/);
});

test("fresh-route flag is set once and consumed once", () => {
  const store = new Map();
  const storage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  assert.equal(consumeFreshRouteRequest(storage), false);
  requestFreshRoute(storage);
  assert.equal(store.get(START_FRESH_ROUTE_KEY), "1");
  assert.equal(consumeFreshRouteRequest(storage), true);
  assert.equal(consumeFreshRouteRequest(storage), false);
  // Blocked storage must never throw into navigation.
  const blocked = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
    removeItem: () => { throw new Error("blocked"); },
  };
  requestFreshRoute(blocked);
  assert.equal(consumeFreshRouteRequest(blocked), false);
});

test("example route shows a phase timeline and fresh-route CTA for returning users", () => {
  assert.match(sampleCard, /sample-phase-timeline/);
  assert.match(sampleCard, /Start a fresh route — 6 questions/);
  assert.match(css, /\.sample-phase-timeline li::before/);
});

test("home: no duplicated Tiny build label, zero-stats hidden until progress", () => {
  assert.equal((today.match(/Tiny build/g) ?? []).length, 1);
  // Visual polish PR A: per-stat visibility (lib/dashboardStats)
  // replaced the all-or-nothing fresh gate — zero stats stay hidden
  // individually, with next-step framing when none have anything to say.
  assert.match(today, /\{statVisibility\.hasAny \? \(\s*<div className="today-stats">/);
  assert.match(today, /today-next-step/);
  assert.match(today, /\{!guided && \(\s*<div className="next-session"/);
});

test("home contrast and toolbar declutter rules are present", () => {
  assert.match(css, /\.today-stats\{font-size:12\.5px;color:#b8c6da\}/);
  assert.match(css, /\.app-shell\[data-theme="light"\] \.today-stats\{color:#42566e\}/);
  assert.match(css, /@media\(max-width:760px\)\{\s*\/\* Toolbar declutter[\s\S]*?\.week-pill\{display:none\}/);
  // Axe caught white-on-accent in the demo toggle (dark theme accent
  // is a light blue): selected label must be dark navy there.
  assert.match(css, /\.difference-toggle button\.selected\{background:var\(--dl-accent\);color:#0b1220\}/);
});
