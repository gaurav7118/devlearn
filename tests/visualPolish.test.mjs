import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { todayStatVisibility, dashboardStatVisibility } =
  require("../node_modules/.cache/devlearn-tests/lib/dashboardStats.js");
const { resolveWorkspacePage, workspacePagePath, PAGE_LABELS } =
  require("../node_modules/.cache/devlearn-tests/lib/navigation.js");

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Zero stats read as failure: a fresh route shows no 0% / 0 done /
// 0 projects / no-streak row at all (next-step framing instead).
test("today stats: fresh route hides every zero stat", () => {
  const visibility = todayStatVisibility({
    percent: 0, skillsDone: 0, skillsKnown: 0,
    projectsDone: 0, hoursDone: 0, streak: 0,
  });
  assert.deepEqual(visibility, {
    showProgress: false, showSkills: false, showProjects: false,
    showHours: false, showStreak: false, hasAny: false,
  });
});

test("today stats: each stat appears only once its progress exists", () => {
  // Only known skills: percent + skills show; projects/hours/streak stay hidden.
  const knownOnly = todayStatVisibility({
    percent: 12, skillsDone: 0, skillsKnown: 4,
    projectsDone: 0, hoursDone: 0, streak: 0,
  });
  assert.equal(knownOnly.showProgress, true);
  assert.equal(knownOnly.showSkills, true);
  assert.equal(knownOnly.showProjects, false);
  assert.equal(knownOnly.showHours, false);
  assert.equal(knownOnly.showStreak, false);
  assert.equal(knownOnly.hasAny, true);

  const underway = todayStatVisibility({
    percent: 40, skillsDone: 9, skillsKnown: 4,
    projectsDone: 1, hoursDone: 23.5, streak: 3,
  });
  assert.ok(Object.values(underway).every(Boolean));
});

test("dashboard stats: zero tiles hidden, completed-only never shows Active 0", () => {
  const empty = dashboardStatVisibility({
    activeProjects: 0, completedProjects: 0, weeklyTargetSet: false,
  });
  assert.equal(empty.projectsTile, null);
  assert.equal(empty.showWeekly, false);
  assert.equal(empty.hasAny, false);

  const completedOnly = dashboardStatVisibility({
    activeProjects: 0, completedProjects: 2, weeklyTargetSet: true,
  });
  assert.equal(completedOnly.projectsTile.label, "Projects completed");
  assert.equal(completedOnly.projectsTile.value, "2");

  const active = dashboardStatVisibility({
    activeProjects: 1, completedProjects: 2, weeklyTargetSet: false,
  });
  assert.equal(active.projectsTile.label, "Active projects");
  assert.match(active.projectsTile.sub, /2 completed/);
  assert.equal(active.hasAny, true);
});

// Returning learners can reach the landing promise again without
// disturbing their saved route: /about is routable, labelled, and
// linked from the brand, mobile More sheet and footer.
test("about page is routable and linked from brand, More and footer", () => {
  assert.equal(resolveWorkspacePage("/about"), "about");
  assert.equal(workspacePagePath("about"), "/about");
  assert.equal(PAGE_LABELS.about, "About DevLearner");

  const workspace = read("src/components/DevLearnWorkspace.tsx");
  assert.match(workspace, /className="toolbar-brand" onClick=\{\(\)=>goToPage\("about"\)\}/);
  assert.match(workspace, /aria-label="About DevLearner"/);
  assert.match(workspace, /page==="about"&&<AboutPage/);
  assert.match(workspace, /setPage\("about"\)\}>About<\/button>/);

  const nav = read("src/components/WorkspaceNavigation.tsx");
  assert.match(nav, /className="brand-home"[\s\S]*?onNavigate\("about"\)/);
  assert.match(nav, /<span>About DevLearner<\/span>/);

  const about = read("src/pages/AboutPage.tsx");
  assert.match(about, /Your route, not everyone/);
  assert.match(about, /saved route stays exactly as it is/);
  assert.match(about, /Share DevLearner/);
  // Distinct landing feel vs Home workspace (30 Dec 2026).
  assert.match(about, /className="guest-landing about-page"/);
  assert.match(about, /about-hero/);
  assert.match(about, /A route that knows where you/);
  assert.match(about, /re-plans when life happens/);
  assert.match(about, /HOW IT WORKS/);
  assert.match(about, /about-final/);
  const css = read("src/styles.css");
  assert.match(css, /\.about-hero\{text-align:center/);
  assert.match(css, /\.about-hero h1\{font-size:clamp\(36px,7vw,56px\)/);
  // Fresh-route flow untouched: About never requests a fresh route.
  assert.doesNotMatch(about, /requestFreshRoute/);
});

// Toolbar brand, opaque topbar (glow clip) and balanced tiles are
// CSS-level guarantees; pin them like the other spacing
// regressions. Export left the topbar (30 Dec 2026, Gaurav's call)
// and lives in Settings as "Export backup".
test("toolbar brand, opaque topbar, balanced tiles; export in Settings", () => {
  const css = read("src/styles.css");
  assert.match(css, /\.topbar\{position:relative;z-index:5;background:var\(--dl-bg\)\}/);
  assert.match(css, /\.toolbar-brand\{display:none\}/);
  assert.match(css, /@media\(max-width:760px\)\{[\s\S]*?\.toolbar-brand\{display:inline-flex/);
  assert.match(css, /@media\(max-width:480px\)\{[\s\S]*?\.topbar:has\(\.back-to-home\) \.toolbar-brand strong\{display:none\}/);
  assert.match(css, /\.stats-grid\{grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,150px\),1fr\)\)\}/);
  const workspace = read("src/components/DevLearnWorkspace.tsx");
  assert.ok(!workspace.includes("export-btn"), "Export must not return to the topbar");
  const settings = read("src/pages/SettingsPage.tsx");
  assert.match(settings, /<Download size=\{16\}\/> Export backup/);
});
