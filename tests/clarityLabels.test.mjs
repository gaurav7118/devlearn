import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  shortSkillName,
  prerequisiteWarningText,
  goToPrerequisiteLabel,
  knowPrerequisiteLabel,
  skipSkillLabel,
  microCheckSampleLabel,
  phaseSkillWeeks,
} = require("../node_modules/.cache/devlearn-tests/lib/clarityLabels.js");

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("short names keep identity, drop detail after colon/paren", () => {
  assert.equal(shortSkillName("SQL basics: query, join, aggregate"), "SQL basics");
  assert.equal(shortSkillName("ML concepts: train/test, overfitting, metrics"), "ML concepts");
  assert.equal(
    shortSkillName("Linear algebra intuition (vectors, matrices)"),
    "Linear algebra intuition",
  );
  assert.equal(
    shortSkillName("Probability & statistics essentials"),
    "Probability & statistics essentials",
  );
  assert.equal(shortSkillName("How the web & HTTP APIs work"), "How the web & HTTP APIs work");
  const long = shortSkillName("A very long skill title that keeps going and going here");
  assert.ok(long.length <= 41 && long.endsWith("…"), long);
});

test("prerequisite labels name their object (no this/that decoding)", () => {
  const missing = ["Probability & statistics essentials"];
  assert.equal(
    prerequisiteWarningText(missing),
    "Needs Probability & statistics essentials first — not done yet.",
  );
  assert.equal(goToPrerequisiteLabel(missing), "Go to Probability & statistics essentials");
  assert.equal(
    knowPrerequisiteLabel(missing),
    "I already know Probability & statistics essentials",
  );
  assert.equal(skipSkillLabel("ML concepts: train/test, overfitting, metrics"), "Skip ML concepts — I know it");
  // Multiple prerequisites stay explicit.
  assert.equal(prerequisiteWarningText(["A skill", "B skill"]), "Needs A skill and B skill first — not done yet.");
  assert.equal(goToPrerequisiteLabel(["A skill", "B skill"]), "Go to A skill +1 more");
  assert.equal(knowPrerequisiteLabel(["A skill", "B skill"]), "I already know A skill and B skill");
  assert.equal(prerequisiteWarningText([]), "");
});

test("phase skill weeks derive from occurrences, split skills show range", () => {
  const weeks = [
    { displayWeek: 1, items: [
      { kind: "skill", id: "http" }, { kind: "skill", id: "linux" }, { kind: "skill", id: "sql" },
    ] },
    { displayWeek: 2, items: [
      { kind: "skill", id: "sql" }, { kind: "skill", id: "postgres" }, { kind: "project", id: "p1" },
    ] },
  ];
  const result = phaseSkillWeeks(weeks, ["http", "linux", "sql", "postgres", "pinned-done"]);
  assert.deepEqual(result.map((entry) => entry.weekLabel), [
    "Week 1", "Week 1", "Weeks 1–2", "Week 2", "",
  ]);
  assert.equal(result[2].firstWeek, 1);
  assert.equal(result[2].lastWeek, 2);
  assert.equal(result[4].firstWeek, null);
});

test("phase check discloses sample count dynamically", () => {
  assert.equal(microCheckSampleLabel(3), "Quick check — 3 sample questions from this phase");
  assert.equal(microCheckSampleLabel(1), "Quick check — 1 sample question from this phase");
  const card = read("src/components/MicroCheckCard.tsx");
  assert.ok(card.includes("microCheckSampleLabel(prompts.length)"));
  assert.ok(!card.includes("3 explain-it-back prompts"));
});

test("no this/that action labels remain on skill surfaces", () => {
  for (const path of [
    "src/pages/MyPathPage.tsx",
    "src/components/CustomPathToday.tsx",
    "src/components/SkillActionBits.tsx",
  ]) {
    const source = read(path);
    assert.ok(!source.includes('"Do that first"'), path);
    assert.ok(!source.includes("I know this — skip"), path);
    assert.ok(!/I know \{/.test(source), path);
  }
  // Phase rows expand to a skill list with week labels.
  const page = read("src/pages/MyPathPage.tsx");
  assert.ok(page.includes("phaseSkillWeeks("));
  assert.ok(page.includes("phase-skill-list"));
});
