import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");

// CSS consistency audit (30 Dec 2026): descendant selectors must not
// leak into nested components. Each of these previously restyled a
// nested component differently from the same component elsewhere.
test("nested-component selector leaks stay scoped", () => {
  // Week list rule hit nested resources/brief lists (lost margins,
  // brief bullets removed) inside Roadmap weeks.
  assert.match(css, /\.mypath-week>ul\{list-style:none/);
  assert.ok(!/\.mypath-week ul\{/.test(css), "broad .mypath-week ul must not return");
  // Project head rule made brief labels block-level and shrank
  // completion checkbox/field text; interview briefs rendered inline.
  assert.match(css, /\.mypath-project-head b\{display:block/);
  assert.ok(!/\.mypath-project b\{/.test(css), "broad .mypath-project b must not return");
  assert.ok(!/\.mypath-project span\{/.test(css), "broad .mypath-project span must not return");
  // Today focus rule overrode alternatives link spacing and hit
  // the nested I'm-stuck options.
  assert.match(css, /\.today-focus>li>div>a\{/);
  assert.ok(!/\.today-focus a\{/.test(css), "broad .today-focus a must not return");
  assert.ok(!/\.today-focus b\{/.test(css), "broad .today-focus b must not return");
  // Global nav grid stacked the sample-route example links.
  assert.match(css, /\.sidebar nav\{display:grid;gap:5px\}/);
  assert.ok(!/\nnav\{display:grid/.test(css), "global nav grid must not return");
  // Breadcrumb span padding padded the Back label inside its button.
  assert.ok(!/\.crumb span\{/.test(css), "broad .crumb span must not return");
  // Sign-in email field must not inherit the note modal's margin.
  assert.match(css, /\.signin-email-row input\{margin-bottom:0\}/);
});

// One button/card/input size system across pages (was three button
// systems, five card paddings, 39-44px inputs).
test("shared button, card and input sizes are unified", () => {
  assert.match(
    css,
    /\.primary-btn,\.secondary-btn,\.mypath-primary,\.mypath-secondary,\.custom-path-cta\{\s*min-height:44px;padding:12px 18px;border-radius:var\(--dl-radius-control\);font-size:13px\}/,
  );
  assert.match(css, /--dl-radius-card:14px;--dl-radius-inner:12px;--dl-radius-control:10px/);
  assert.match(
    css,
    /\.panel,\.today-card,\.sample-plan,\.difference-demo,\.custom-path-banner,\.daily-quote,\.mypath-week\{\s*border-radius:var\(--dl-radius-card\);padding:18px\}/,
  );
  assert.match(css, /\.modal input,\.modal select,\.signin-email-row input,\.goal-setting select\{\s*min-height:44px/);
  // Landing blocks share one gap; the sample card must not double it.
  assert.match(css, /\.difference-demo,\.sample-plan,\.guest-steps\{margin:0 0 24px\}/);
});

// Light theme kept dark-theme teal/danger/muted values (1.5-2.9:1
// on white). The token and the worst offenders stay fixed.
test("light theme colours meet contrast on light surfaces", () => {
  assert.match(css, /\.app-shell\[data-theme="light"\]\{--dl-teal:#0f766e/);
  assert.match(css, /\.app-shell\[data-theme="light"\] \.danger-btn\{color:#b4233a/);
  assert.match(css, /\.app-shell\[data-theme="light"\] \.review-side>p\{color:#54687f\}/);
});

// Dead CSS from the removed guest-examples block stays removed, the
// undo toast clears the mobile bottom nav, and the error boundary
// fallback is styled like the not-found page.
test("dead CSS removed; toast and error fallback consistent", () => {
  assert.ok(!css.includes(".guest-example"), "guest-example CSS is dead");
  assert.ok(!css.includes(".footer span:last-child"), "conflicting footer rule is dead");
  assert.match(css, /\.undo-toast\{bottom:calc\(84px \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(css, /\.app-error\{max-width:640px/);
});
