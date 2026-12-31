import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Home + Roadmap density pass (31 Dec 2026): one owner per fact.
// Sidebar = goal/profile, Roadmap = stats/phases, Home = today's
// actions. These guards stop the oversized Weekly target card and
// the duplicated sync/goal facts from quietly returning.
test("home: no Weekly target card, phone strip only", () => {
  const dashboard = read("src/components/DashboardPage.tsx");
  assert.ok(!dashboard.includes("stats-grid"), "stat tile grid must not return");
  assert.ok(!dashboard.includes("<Stat"), "big stat tiles must not return");
  assert.ok(dashboard.includes("weekly-target-strip"));
  assert.ok(dashboard.includes("dashboard-stat-strip"));
  assert.equal(existsSync(new URL("../src/components/Stat.tsx", import.meta.url)), false);
  const css = read("src/styles.css");
  // Strip hidden on desktop (sidebar owns the fact), shown on phone.
  assert.match(css, /\.weekly-target-strip\{display:none\}/);
  assert.match(css, /@media\(max-width:760px\)\{\s*\.weekly-target-strip\{display:flex/);
});

test("home: no duplicate saved-on-device strip, quote is a strip", () => {
  const dashboard = read("src/components/DashboardPage.tsx");
  assert.ok(!dashboard.includes("local-notice"));
  const quote = read("src/components/DailyQuoteCard.tsx");
  assert.ok(!quote.includes("panel"), "quote must not regain card chrome");
  const css = read("src/styles.css");
  assert.match(css, /\.daily-quote\{border:0;background:transparent/);
});

test("today: stuck in actions row, named skip demoted below, share in head", () => {
  const today = read("src/components/CustomPathToday.tsx");
  const actions = today.indexOf("today-skill-actions");
  const stuck = today.indexOf("<StuckStep");
  const skip = today.indexOf("skipSkillLabel(item.skill.title)");
  assert.ok(actions > -1 && stuck > actions && skip > stuck);
  assert.ok(!today.includes("today-share"), "share must not own a row again");
  assert.ok(today.includes("today-head-actions"));
  const css = read("src/styles.css");
  assert.match(css, /\.today-card\{border:0;background:transparent;padding:0/);
  assert.match(css, /\.today-skill-actions\{display:flex;flex-wrap:wrap/);
});

test("sidebar goal is a slim row with the no-daily-guilt caption", () => {
  const nav = read("src/components/WorkspaceNavigation.tsx");
  assert.ok(nav.includes("goal-text"));
  assert.ok(nav.includes("no daily guilt"));
  const css = read("src/styles.css");
  assert.match(css, /\.goal-card\{display:flex;align-items:center;gap:10px;padding:10px 12px/);
});

test("roadmap: stat strip, compact phase rows, one sync CTA", () => {
  const page = read("src/pages/MyPathPage.tsx");
  assert.ok(!page.includes("Sign in to sync"), "header owns the sync CTA");
  assert.ok(page.includes("compact"), "phase check uses compact toggle");
  const css = read("src/styles.css");
  assert.match(css, /\.mypath-headline\{display:flex;flex-wrap:wrap;gap:0/);
  assert.match(css, /\.mypath-phases>li\{grid-template-columns:28px minmax\(0,1fr\) auto auto/);
  assert.match(css, /\.mypath-phases \.micro-check:has\(\.micro-check-body\)\{grid-column:1\/-1/);
});
