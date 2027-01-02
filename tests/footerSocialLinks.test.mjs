import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Footer social links: exactly 3 icon-only profile links, decided
// 2027-01-02 — only profiles with live content are shown visibly.
// YouTube joins when the first video publishes; the full 8-profile
// list stays in the hidden JSON-LD sameAs (brandSignals.test.mjs).
const component = readFileSync(
  new URL("../src/components/FooterSocialLinks.tsx", import.meta.url),
  "utf8",
);
const workspace = readFileSync(
  new URL("../src/components/DevLearnWorkspace.tsx", import.meta.url),
  "utf8",
);

const EXPECTED = [
  ["Instagram", "https://www.instagram.com/devlearnerin/"],
  ["X", "https://x.com/devlearnerin"],
  ["LinkedIn", "https://www.linkedin.com/company/devlearnerin"],
];

test("footer social: exactly Instagram, X, LinkedIn in order", () => {
  const entries = [
    ...component.matchAll(/\{ label: "([^"]+)", href: "([^"]+)" \}/g),
  ].map(([, label, href]) => [label, href]);
  assert.deepEqual(entries, EXPECTED);
});

test("footer social: no YouTube/Facebook/GitHub/dev.to/Hashnode link", () => {
  // Check link targets only — the header comment names the held
  // profiles on purpose, so a raw source scan would false-positive.
  const hrefs = [...component.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
  for (const host of [
    "youtube.com",
    "facebook.com",
    "github.com",
    "dev.to",
    "hashnode",
  ]) {
    assert.ok(!hrefs.some((href) => href.includes(host)), host);
  }
});

test("footer social: accessible new-tab links, rendered in footer", () => {
  assert.match(component, /aria-label=\{`DevLearner on \$\{label\}`\}/);
  assert.match(component, /target="_blank"/);
  assert.match(component, /rel="noopener noreferrer"/);
  assert.match(component, /aria-hidden="true"/);
  assert.match(workspace, /<FooterSocialLinks\/>/);
});
