import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const indexHtml = readFileSync(new URL("../index.html", import.meta.url), "utf8");

// Regression (2026-12-28 screenshots): a broad `.mypath-phases span`
// rule set width:24px on every span in a phase row and outranked the
// .mypath-phase-main/.mypath-phase-track overrides, squeezing phase
// names into a 24px column that wrapped vertically over the next row.
test("phase badge sizing is scoped to the number badge only", () => {
  assert.ok(!/\.mypath-phases span\{/.test(css), "broad .mypath-phases span rule must not return");
  assert.match(css, /\.mypath-phases \.mypath-phase-num\{width:24px/);
  assert.match(css, /\.mypath-phase-main\{flex:1;min-width:0;display:grid/);
  assert.match(css, /\.mypath-phases>li\{display:grid;grid-template-columns:28px minmax\(0,1fr\) auto/);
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

// Regression (30 Dec 2026 iPhone PWA screenshot): viewport-fit=cover +
// black-translucent status bar draws the app under the iOS status bar;
// without safe-area-inset-top padding the fixed-height topbar (brand,
// theme, sign-in, export) hid under it in standalone mode.
test("standalone PWA topbar clears the iOS status bar safe area", () => {
  assert.match(indexHtml, /viewport-fit=cover/);
  assert.match(indexHtml, /apple-mobile-web-app-status-bar-style" content="black-translucent"/);
  assert.match(css, /\.topbar\{height:calc\(68px \+ env\(safe-area-inset-top,0px\)\);padding-top:env\(safe-area-inset-top,0px\)/);
  assert.match(css, /\.topbar\{height:calc\(56px \+ env\(safe-area-inset-top,0px\)\)/);
  // Bottom home-indicator inset stays handled by nav + main padding.
  assert.match(css, /\.mobile-bottom-nav\{[^}]*env\(safe-area-inset-bottom\)/);
  assert.match(css, /\.main\{padding-bottom:calc\(78px \+ env\(safe-area-inset-bottom\)\)\}/);
});

// Regression (30 Dec 2026 iPhone screenshot): .mypath-actions.top had
// margin-top:0, so the Adjust/Regenerate/Start-fresh buttons touched
// the "Why this route fits you" text and squeezed into tall two-line
// buttons on phones.
test("roadmap action row clears the why-this-route text and breathes on mobile", () => {
  assert.match(css, /\.mypath-actions\.top\{margin-top:18px\}/);
  assert.match(css, /@media\(max-width:560px\)\{\s*\.mypath-actions\.top\{display:grid;grid-template-columns:1fr 1fr;gap:10px\}/);
  assert.match(css, /\.mypath-actions\.top>:last-child:nth-child\(odd\)\{grid-column:1\/-1\}/);
});

// Regression (1 Jan 2027 iPhone screenshot, PR #154 declutter): the
// long "Phase check · Quick check — 3 sample questions from this
// phase" toggle moved inside the expanded phase at width:100%, but
// its old compact-row white-space:nowrap survived, so the line
// could not wrap and pushed the whole Roadmap sideways (heading
// and phase numbers cut at the left edge). The toggle label must
// wrap inside the card; e2e/responsive.spec.ts covers the
// expanded-phase state at 320/360/393px in both themes.
test("expanded phase-check toggle wraps instead of overflowing", () => {
  assert.ok(
    !/\.mypath-phases \.micro-check-toggle\{[^}]*white-space:nowrap/.test(css),
    "phase micro-check toggle must not be nowrap",
  );
  assert.match(css, /\.phase-expanded \.micro-check\{[^}]*min-width:0;max-width:100%\}/);
  assert.match(css, /\.phase-expanded \.micro-check-toggle\{[^}]*white-space:normal;min-width:0\}/);
  assert.match(css, /\.phase-expanded \.micro-check-toggle>span\{min-width:0;overflow-wrap:break-word\}/);
});
