import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { deriveProofCard, buildProofCardSvg, PROOF_CARD_URL } =
  require("../node_modules/.cache/devlearn-tests/lib/proofCard.js");

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const component = read("../src/components/ProofCardShare.tsx");
const today = read("../src/components/CustomPathToday.tsx");
const myPath = read("../src/pages/MyPathPage.tsx");
const analytics = read("../src/lib/analytics.ts");
const legal = read("../src/data/legalContent.ts");
const styles = read("../src/styles.css");

const base = {
  goalTitle: "AI Engineer job",
  weeklyHours: 5,
  totalWeeks: 24,
  remainingWeeks: 24,
  skillsDone: 0,
  skillsKnown: 0,
  skippedAtStart: 8,
  skillsTotal: 30,
  projectsDone: 0,
  projectsTotal: 4,
  shippedProjectTitles: [],
  percent: 0,
  streak: 0,
  finishDateLabel: "14 Jun 2027",
  allDone: false,
};

test("zero-progress card is honest: route ready, no fake done/streak/shipped", () => {
  const card = deriveProofCard(base);
  assert.equal(card.headline, "My route is ready");
  assert.match(card.subline, /AI Engineer job · built around my 5 hrs\/week/);
  assert.deepEqual(
    card.stats.map((s) => `${s.value} ${s.label}`),
    ["5 hrs/week my pace", "30 skills in my route", "8 skipped — already known", "14 Jun 2027 finish estimate"],
  );
  assert.match(card.proofLine, /24-week route, 4 proof projects planned — starting now/);
  assert.doesNotMatch(card.shareText, /shipped|streak|XP|rank/i);
  assert.match(card.shareText, /30 skills \(8 skipped — already known\) at 5 hrs\/week/);
});

test("in-progress card uses real numbers: done, skipped+known, shipped, streak", () => {
  const card = deriveProofCard({
    ...base,
    remainingWeeks: 10,
    skillsDone: 12,
    skillsKnown: 2,
    projectsDone: 1,
    shippedProjectTitles: ["LLM chat app with evals"],
    percent: 41,
    streak: 3,
  });
  assert.equal(card.headline, "41% through my route");
  const stats = card.stats.map((s) => `${s.value} ${s.label}`);
  assert.ok(stats.includes("12/30 skills done"));
  assert.ok(stats.includes("10 skipped — already known")); // 8 at start + 2 known
  assert.ok(stats.includes("1/4 proof project shipped"));
  assert.equal(stats.length, 4); // capped: streak yields to proof stats
  assert.match(card.proofLine, /Proof shipped: LLM chat app with evals/);
  assert.match(card.shareText, /12\/30 skills done, 10 skipped as already known, 1 proof project shipped/);
});

test("no skipped and no shipped: weeks + finish estimate fill the card, no zeros", () => {
  const card = deriveProofCard({ ...base, skippedAtStart: 0, skillsDone: 3, percent: 9, remainingWeeks: 20, streak: 3 });
  const stats = card.stats.map((s) => `${s.value} ${s.label}`);
  assert.ok(stats.includes("3 weeks weekly streak"));
  assert.ok(stats.includes("14 Jun 2027 finish estimate"));
  assert.doesNotMatch(stats.join(" "), /\b0\b/);
  assert.match(card.proofLine, /~20 weeks of route left/);
});

test("completed route card claims only what was done", () => {
  const card = deriveProofCard({
    ...base,
    remainingWeeks: 0,
    skillsDone: 30,
    projectsDone: 4,
    shippedProjectTitles: ["A", "B", "C", "D"],
    percent: 100,
    finishDateLabel: null,
    allDone: true,
  });
  assert.equal(card.headline, "Route complete — proof shipped");
  assert.deepEqual(card.shippedProjectTitles, ["A", "B", "C"]); // capped at 3
  assert.match(card.shareText, /I finished my DevLearner route/);
});

test("share URL carries the proof-card UTM convention", () => {
  assert.equal(
    PROOF_CARD_URL,
    "https://devlearner.co.in/?utm_source=proof_card&utm_medium=share&utm_campaign=route_card",
  );
  assert.equal(deriveProofCard(base).shareUrl, PROOF_CARD_URL);
});

test("SVG is the dark brand card at social size, escaped, with real numbers", () => {
  const svg = buildProofCardSvg(
    deriveProofCard({ ...base, goalTitle: "AI <Engineer> & friends", skillsDone: 12, percent: 41 }),
  );
  assert.match(svg, /width="1200" height="630"/);
  assert.match(svg, /fill="#0b1020"/);
  assert.match(svg, /#62a8ff/); // blue bar
  assert.match(svg, /41% through my route/);
  assert.match(svg, /AI &lt;Engineer&gt; &amp; friends/);
  assert.doesNotMatch(svg, /<Engineer>/);
  assert.match(svg, /devlearner\.co\.in/);
});

test("privacy: no name/email anywhere, event is method-only, legal copy matches", () => {
  assert.doesNotMatch(component, /session|supabase|user\.|displayName/i);
  assert.match(analytics, /"proof_card_shared"/);
  assert.match(analytics, /trackProofCardShared = \(\s*method: "share" \| "copy" \| "download"/);
  assert.match(legal, /route\/proof card shared \(with only the method/);
  assert.match(legal, /generated on your device/);
  assert.match(legal, /carries no name or email, and is not uploaded/);
});

test("entry points: dashboard Today card and saved Roadmap actions", () => {
  assert.match(today, /<ProofCardShare card=\{proofCard\}/);
  assert.match(myPath, /\{saved && <ProofCardShare card=\{proofCard\}/);
  // Toolbar untouched: no proof-card entry in the topbar component.
  assert.doesNotMatch(read("../src/components/DevLearnWorkspace.tsx"), /ProofCard/);
});

test("share flow: preview modal, native share with file, copy + download fallbacks", () => {
  assert.match(component, /role="dialog"/);
  assert.match(component, /useDialogFocus/);
  assert.match(component, /canShare\?\.\(\{ files: \[file\] \}\)/);
  assert.match(component, /AbortError/); // dismissed sheet is not an error/event
  assert.match(component, /devlearner-route-card\.png/);
  assert.match(component, /role="status"/); // feedback announced
  assert.match(styles, /\.proof-card-preview\{background:#0b1020/);
  assert.match(styles, /\.proof-card-actions \.primary-btn,\.proof-card-actions \.secondary-btn\{min-height:44px/);
});

test("streak shows only when real and a stat slot is free", () => {
  const card = deriveProofCard({
    ...base, skippedAtStart: 0, skillsDone: 3, percent: 9,
    projectsDone: 1, shippedProjectTitles: ["X"], streak: 3,
  });
  assert.ok(card.stats.map((s) => `${s.value} ${s.label}`).includes("3 weeks weekly streak"));
  // Zero streak never shows; skipped-known outranks streak.
  assert.doesNotMatch(deriveProofCard(base).stats.map((s) => s.label).join(" "), /streak/);
  assert.ok(card.stats.length <= 4);
});
