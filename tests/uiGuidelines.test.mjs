import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// UI/UX guidelines pass (31 Dec 2026): WCAG 2.2 AA contrast and
// target size, HIG 44pt targets, one visible primary action.
// These guards stop the buried-CTA / low-contrast regressions
// from quietly returning in a later CSS edit.
test("sample card: primary CTA + trust strip render before weeks/FAQ", () => {
  const card = read("src/components/SamplePlanCard.tsx");
  const topCta = card.indexOf("sample-plan-cta-top");
  const weeks = card.indexOf("sample-plan-weeks");
  const faq = card.indexOf("sample-plan-faq");
  assert.ok(topCta > -1 && weeks > -1 && faq > -1);
  assert.ok(topCta < weeks && topCta < faq, "top CTA must precede weeks and FAQ");
  // Bottom CTA still exists for readers who finish the page.
  assert.equal(card.match(/primary-btn guest-cta/g).length, 2);
  for (const claim of [
    "Free resources — no course to sell",
    "Skips what you already know",
    "Fits your weekly hours",
    "No sign-up needed",
  ]) {
    assert.ok(card.includes(claim), `trust claim missing: ${claim}`);
  }
});

test("prerender: persona pages mirror top CTA + trust claims", () => {
  const prerender = read("scripts/prerender.mjs");
  assert.match(prerender, /Build my route — 6 questions<\/a>/);
  assert.match(prerender, /Free resources — no course to sell/);
});

test("contrast tokens: white-on-accent and muted text meet AA", () => {
  const css = read("src/styles.css");
  // White on --dl-accent-strong (#256cae dark / #246fba light) >= 5.2:1.
  assert.match(css, /:root\{--dl-accent-strong:#256cae\}/);
  assert.match(css, /--dl-accent-strong:#246fba/);
  assert.match(css, /\.mypath-primary,\.custom-path-cta,\.toast-action\{background:var\(--dl-accent-strong\)\}/);
  // Primary gradient ends give white >= 4.6:1 (was 3.4:1).
  assert.match(css, /\.primary-btn\{background:linear-gradient\(120deg,#2b78c4,#1f639f\)\}/);
  // Footer / stat / note small text use the AA muted token.
  assert.match(css, /\.footer\{color:var\(--dl-muted\)\}/);
  assert.match(css, /\.stat-card small,\.note-card>small,\.time-split span\{color:var\(--dl-muted\)\}/);
});

test("tap targets: 44px floor on links, icon buttons, checkboxes", () => {
  const css = read("src/styles.css");
  assert.match(css, /\.footer-link\{min-height:44px/);
  assert.match(css, /\.sample-plan-routes a\{[^}]*min-height:44px/);
  assert.match(css, /\.icon-btn,\.icon-btn\.subtle\{width:44px;height:44px/);
  assert.match(css, /\.today-check\{width:44px;height:44px\}/);
  assert.match(css, /\.mypath-check,\.guided-checklist label\{min-height:44px/);
  assert.match(css, /\.guest-cta\{min-height:52px/);
});

test("readability + focus: measure cap and scroll padding", () => {
  const css = read("src/styles.css");
  assert.match(css, /max-width:68ch/);
  assert.match(css, /scroll-padding-top:96px/);
  assert.match(css, /:focus-visible\{outline:2px solid/);
});

test("colour system: one primary fill, quiet links/decoration", () => {
  const css = read("src/styles.css");
  // Link + danger tokens exist for both themes.
  assert.match(css, /:root\{--dl-link:#7db4ea;--dl-danger:#ff9db0\}/);
  assert.match(css, /--dl-link:#1d67a9;--dl-danger:#b4233a/);
  // Decoration/labels muted, not accent.
  assert.match(css, /\.eyebrow,[^{]*\{color:var\(--dl-muted\)\}/);
  // Progress bars one colour; selected pill uses primary token.
  assert.match(css, /\.progress-track span,\.mypath-progress span,\.mypath-phase-track>span\{\s*background:var\(--dl-accent-strong\)\}/);
  assert.match(css, /\.difference-toggle button\.selected\{background:var\(--dl-accent-strong\);color:#fff/);
  // Selected state not colour alone.
  assert.match(css, /\.mypath-option\.selected,\.mypath-chip\.selected\{[^}]*box-shadow:inset 0 0 0 1px var\(--dl-accent\);font-weight:700\}/);
});
