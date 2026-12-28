import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

// Regression (2026-12-28 screenshots): a broad `.mypath-phases span`
// rule set width:24px on every span in a phase row and outranked the
// .mypath-phase-main/.mypath-phase-track overrides, squeezing phase
// names into a 24px column that wrapped vertically over the next row.
test("phase badge sizing is scoped to the number badge only", () => {
  assert.ok(!/\.mypath-phases span\{/.test(css), "broad .mypath-phases span rule must not return");
  assert.match(css, /\.mypath-phases \.mypath-phase-num\{width:24px/);
  assert.match(css, /\.mypath-phase-main\{flex:1;min-width:0;display:grid/);
  assert.match(css, /\.mypath-phases li\{display:grid;grid-template-columns:28px minmax\(0,1fr\) auto/);
});

// Regression: .mypath-hint's -4px top margin is for hints directly
// under a legend; after the learning-style pills it crushed the gap.
test("hint after chip/option controls gets breathing room", () => {
  assert.match(css, /\.mypath-chips\+\.mypath-hint[^{]*\{margin-top:10px\}/);
});

// Footer copyright line must stack above the links on mobile instead of
// crowding Privacy/Terms/Feedback on the same row.
test("footer stacks brand above links on mobile", () => {
  assert.match(css, /\.footer-brand\{min-width:0;line-height:1\.6\}/);
  assert.match(css, /@media\(max-width:760px\)\{\s*\.footer\{flex-direction:column;align-items:flex-start/);
});
