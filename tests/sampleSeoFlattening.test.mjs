import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// Sample/SEO/About flattening (31 Dec 2026, second density PR):
// the example-route article must not regain its giant wrapping
// card, stat boxes, or a middle CTA repeat.
test("sample article: unboxed centred column, stat strip, two CTAs", () => {
  const css = read("src/styles.css");
  assert.match(css, /\.sample-plan\{border:0;background:transparent;padding:0;margin:8px auto 24px;max-width:760px\}/);
  assert.match(css, /\.sample-plan-stats\{display:flex;flex-wrap:wrap;gap:0/);
  assert.match(css, /\.sample-plan-stats>div\+div\{border-left:1px solid var\(--dl-border\)\}/);
  assert.match(css, /\.sample-plan-cta-bottom\{display:flex;flex-wrap:wrap/);
  const card = read("src/components/SamplePlanCard.tsx");
  // Exactly top + bottom primary CTAs; no middle repeat.
  assert.equal(card.match(/primary-btn guest-cta/g).length, 2);
  assert.ok(card.includes("sample-plan-cta-top"));
  assert.ok(card.includes("sample-plan-cta-bottom"));
  // Trust strip and 44px example-route pills survive flattening.
  assert.ok(card.includes("sample-plan-trust"));
  assert.match(css, /\.sample-plan-routes a\{[^}]*min-height:44px/);
});

test("about: hero/final/difference/steps carry no card chrome", () => {
  const css = read("src/styles.css");
  assert.match(css, /\.about-hero\{border:0;background:transparent/);
  assert.match(css, /\.about-final\{border:0;background:transparent;border-top:1px solid var\(--dl-border\)/);
  assert.match(css, /\.difference-demo\{border:0;background:transparent;padding:0/);
  assert.match(css, /\.guest-step\{border:0;background:transparent;padding:2px 0\}/);
});
