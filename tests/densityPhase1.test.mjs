import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const require = createRequire(import.meta.url);
const { resourceMetaChips } = require(
  "../node_modules/.cache/devlearn-tests/lib/resourceLabels.js",
);

// Density Phase 1 (31 Dec 2026 night): Home + Roadmap phone/desktop.
test("resource meta chips carry the same facts as the old grey wall", () => {
  const video = {
    title: "APIs for Beginners (freeCodeCamp.org)",
    url: "https://www.youtube.com/watch?v=x",
    kind: "video",
    free: true,
    hours: 3,
    level: "basics",
    publishedYear: 2023,
    lastChecked: "2026-12",
  };
  const { chips, why, whyFull } = resourceMetaChips(video, {
    recommended: true,
    speedTip: "1x, code along",
    includeHours: true,
  });
  assert.deepEqual(chips, [
    "Recommended",
    "Basics",
    "Video · freeCodeCamp.org",
    "2023",
    "checked Dec 2026",
    "1x, code along",
    "~3h",
    "free",
  ]);
  assert.equal(why, "Foundations first");
  assert.match(whyFull, /assumes little prior knowledge/);
  const today = read("src/components/CustomPathToday.tsx");
  assert.ok(today.includes("<ResourceMeta"), "today uses chips, not the wall");
  assert.ok(!today.includes("resourceMetaLine"));
});

test("today: More + stuck share one actions row, named skip demoted below", () => {
  const today = read("src/components/CustomPathToday.tsx");
  const actions = today.indexOf("today-skill-actions");
  const more = today.indexOf("today-more-options");
  const stuck = today.indexOf("<StuckStep");
  const skip = today.indexOf("skipSkillLabel(item.skill.title)");
  assert.ok(actions > -1 && more > actions && stuck > more && skip > stuck);
  // No duplicate roadmap link: Full roadmap in Today head only.
  const dashboard = read("src/components/DashboardPage.tsx");
  assert.ok(!dashboard.includes("View roadmap"));
  assert.ok(today.includes("Full roadmap"));
  // Share demoted to a quiet text button.
  assert.ok(today.includes("text-btn share-quiet-btn"));
});

test("roadmap: honest check calm, actions unequal, reasons compact", () => {
  const page = read("src/pages/MyPathPage.tsx");
  assert.ok(page.includes("mypath-action-fresh"), "start fresh separated");
  assert.ok(page.includes("mypath-action-quiet"), "share demoted");
  assert.ok(page.includes("mypath-reasons compact"));
  assert.ok(page.includes("mypath-reason-tag"));
  // Full rationale no longer repeated per item in the row body.
  assert.ok(!page.includes("— {item.reason}"));
  const css = read("src/styles.css");
  assert.match(css, /\.mypath-honest\{[^}]*border-left:3px solid var\(--dl-warning\)/);
  assert.ok(!/\.mypath-honest\{[^}]*border:1px solid var\(--status-warning\)/.test(css.split("Density Phase 1")[1] ?? ""));
});

test("phase rows compact, checkbox visual small, disabled legible", () => {
  const css = read("src/styles.css");
  const phase1 = css.split("Density Phase 1")[1] ?? "";
  assert.match(phase1, /\.mypath-phases>li\{[^}]*min-height:52px/);
  assert.match(phase1, /\.mypath-phase-track\{[^}]*color-mix/);
  assert.match(phase1, /\.today-check\{width:44px;height:44px;border:0/);
  assert.match(phase1, /\.empty-check\{width:20px;height:20px/);
  assert.match(phase1, /\.primary-btn:disabled[^}]*color:var\(--dl-muted\)/);
  assert.match(phase1, /\.quote-refresh\{[^}]*border:0;background:transparent/);
});
