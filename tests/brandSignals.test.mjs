import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Brand/entity signals live in the prerender script (it has build-time
// side effects, so it cannot be imported) — guard the source contract:
// Organization + WebSite JSON-LD on every prerendered page, complete
// sameAs profile list, brand-only identity (no personal name, no fake
// ratings/reviews).
const prerender = readFileSync(
  new URL("../scripts/prerender.mjs", import.meta.url),
  "utf8",
);

const SAME_AS = [
  "https://www.youtube.com/@devlearnerin",
  "https://www.instagram.com/devlearnerin/",
  "https://x.com/devlearnerin",
  "https://www.linkedin.com/company/devlearnerin",
  "https://www.facebook.com/devlearnerin",
  "https://dev.to/devlearnerin",
  "https://devlearnerin.hashnode.dev",
  "https://github.com/devlearnerin",
];

test("brand signals: Organization + WebSite JSON-LD injected on every page", () => {
  assert.match(prerender, /"@type": "Organization"/);
  assert.match(prerender, /"@type": "WebSite"/);
  assert.match(prerender, /name: "DevLearner"/);
  assert.match(prerender, /url: "https:\/\/devlearner\.co\.in\/"/);
  assert.match(
    prerender,
    /logo: "https:\/\/devlearner\.co\.in\/apple-touch-icon-v2\.png"/,
  );
  // Injected unconditionally in page(), not only via extraHead, so the
  // homepage and persona pages (which add FAQPage) all carry it.
  assert.match(prerender, /\$\{brandHead\}\$\{extraHead\}/);
  assert.match(prerender, /"@type": "FAQPage"/);
});

test("brand signals: sameAs lists all 8 brand profiles exactly once", () => {
  for (const url of SAME_AS) {
    assert.equal(prerender.split(`"${url}"`).length - 1, 1, url);
  }
});

test("brand signals: brand-only identity, no personal or fake-trust fields", () => {
  assert.doesNotMatch(prerender, /Gaurav|Shukla/);
  assert.doesNotMatch(
    prerender,
    /aggregateRating|reviewCount|ratingValue|"founder"/,
  );
  assert.match(prerender, /Your route, not everyone's roadmap/);
});
