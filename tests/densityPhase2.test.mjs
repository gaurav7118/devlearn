import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Density Phase 2 (1 Jan 2027): Settings/Knowledge/Weekly/misc.
test("knowledge: one Add note in zero state, search hidden until notes exist", () => {
  const page = read("src/pages/KnowledgePage.tsx");
  assert.match(page, /action=\{notes\.length \?/);
  assert.match(page, /\{notes\.length > 0 && <div className="search-box">/);
  assert.match(page, /notes\.length===0&&<button className="primary-btn"/);
});
test("settings: no appearance tip, one primary Export backup", () => {
  const page = read("src/pages/SettingsPage.tsx");
  assert.ok(!page.includes("Use the theme button in the top bar"));
  assert.equal((page.match(/primary-btn" onClick=\{exportData\}/g) || []).length, 1);
  assert.match(page, /text-btn settings-export-quiet/);
});
test("displayed totals rounded, honest maths exact", () => {
  for (const f of ["src/components/DifferenceDemo.tsx","src/components/SamplePlanCard.tsx","src/pages/MyPathPage.tsx","src/components/CustomPathToday.tsx","src/lib/samplePlan.ts"])
    assert.ok(read(f).includes("approxHours"), f);
  assert.match(read("src/pages/MyPathPage.tsx"), /Honest check:<\/b> \{approxHours\(path\.totalHours\)\} at/);
  assert.ok(read("scripts/prerender.mjs").includes("Math.round(plan.path.totalHours)"));
});
test("legal unboxed, review save hint, chosen line once on About", () => {
  assert.ok(!read("src/pages/LegalPage.tsx").includes("panel legal-page"));
  assert.match(read("src/pages/ReviewPage.tsx"), /Write a line in any box to save/);
  assert.match(read("src/pages/AboutPage.tsx"), /<DifferenceDemo hideReliability \/>/);
});
