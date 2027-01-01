import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const require = createRequire(import.meta.url);
const { resourceMetaDeclutter } = require(
  "../node_modules/.cache/devlearn-tests/lib/resourceLabels.js",
);

// Declutter + phases (1 Jan 2027): one meta line, chips/why behind
// Details, short skip with full aria-label, one phase chevron.
test("resource meta: one decision line, rest behind Details", () => {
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
  const meta = resourceMetaDeclutter(video, {
    recommended: true,
    speedTip: "1x, code along",
    includeHours: true,
  });
  assert.equal(meta.summary, "Recommended · Video · freeCodeCamp.org · ~3h · free");
  assert.deepEqual(meta.detailChips, ["Basics", "2023", "checked Dec 2026", "1x, code along"]);
  assert.equal(meta.why, "Foundations first");
  assert.ok(!meta.summary.includes("Foundations"), "generic why not in summary");
  const bits = read("src/components/SkillActionBits.tsx");
  assert.ok(bits.includes("resource-details-toggle"), "Details toggle exists");
  assert.ok(bits.includes("useState(false)"), "details collapsed by default");
  assert.ok(bits.includes("resource-link-tail"), "icon tail nowrap unit");
});

test("short skip label keeps full skill name in aria-label", () => {
  for (const file of ["src/components/CustomPathToday.tsx", "src/pages/MyPathPage.tsx"]) {
    const src = read(file);
    assert.ok(src.includes("skipSkillLabel("), `${file} uses short skip`);
    assert.match(src, /aria-label=\{`Skip — I know it: \$\{[^}]+\}`\}/);
  }
});

test("phases: one chevron, Phase check inside expanded, concise count", () => {
  const page = read("src/pages/MyPathPage.tsx");
  const phases = page.slice(page.indexOf('className="mypath-phases"'), page.indexOf("Proof projects"));
  // Option C: hero branch + compact-row branch, one chevron each
  // (open/closed class pair per branch, never two on one row).
  assert.equal((phases.match(/phase-chevron/g) ?? []).length, 4, "one chevron per phase row branch");
  assert.ok(phases.includes('className="phase-expanded"'));
  assert.ok(
    phases.indexOf("phase-expanded") < phases.indexOf("<MicroCheckCard"),
    "Phase check renders inside expanded phase",
  );
  assert.ok(phases.includes("resolvedCount={phase.resolved}"), "soft state wired from phase progress");
  assert.ok(!phases.includes("compact"), "compact row check removed");
  assert.ok(phases.includes("`${phase.resolved}/${phase.total}"), "concise saved count");
  const micro = read("src/components/MicroCheckCard.tsx");
  assert.ok(micro.includes("micro-check-start-pill"), "check toggle has Start pill + chevron affordance");
  assert.ok(micro.includes("microCheckSampleLabel"), "sample label preserved");
});

test("repeated copy shortened, expanded content one left edge", () => {
  for (const file of ["src/components/CustomPathToday.tsx", "src/pages/MyPathPage.tsx"]) {
    const src = read(file);
    assert.ok(src.includes("Pick one — all free."), file);
    assert.ok(!src.includes("options, not a checklist"), file);
  }
  const css = read("src/styles.css");
  const declutter = css.split("Declutter + phases")[1] ?? "";
  assert.match(declutter, /\.resource-link-tail\{white-space:nowrap\}/);
  assert.match(declutter, /\.mypath-skill \.mypath-resources,[^}]*margin-left:0/);
  assert.match(declutter, /\.mypath-phase-track\{grid-column:2\/-1/);
  assert.match(declutter, /\.resource-details-toggle\{[^}]*min-height:44px/);
});
