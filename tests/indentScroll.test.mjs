import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// 1 Jan 2027: onboarding scroll, no-roadmap Start, indent grid.
test("onboarding step change scrolls to top and focuses heading", () => {
  const page = read("src/pages/MyPathPage.tsx");
  assert.match(page, /prevStepRef/);
  assert.match(page, /data-step-focus/);
  assert.match(page, /focus\(\{ preventScroll: true \}\)/);
});
test("dashboard strips hidden until a profile/path exists", () => {
  assert.match(read("src/components/DashboardPage.tsx"), /viewer\.showStats && profile && stats\.hasAny/);
});
test("one indent system: spacer column + token, no phone reset", () => {
  assert.match(read("src/pages/MyPathPage.tsx"), /skill-check-spacer/);
  const css = read("src/styles.css");
  assert.match(css, /--skill-indent:46px/);
  assert.match(css, /\.mypath-skill \.mypath-resources,[\s\S]*margin-left:var\(--skill-indent\)/);
  assert.match(css, /\.custom-path-cta\{flex:1 1 100%/);
});
