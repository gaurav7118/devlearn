import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const {
  skillOccurrenceKey,
  toggleAccordionKey,
  isContinuationPart,
  partialResourceGuidance,
} = require("../node_modules/.cache/devlearn-tests/lib/weekList.js");
const { SKILLS } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");
const { orderResources } = require(
  "../node_modules/.cache/devlearn-tests/lib/pathPresentation.js",
);

test("split skill parts have distinct occurrence keys", () => {
  const part1 = skillOccurrenceKey(0, "sql-basics", 1);
  const part2 = skillOccurrenceKey(1, "sql-basics", 2);
  assert.notEqual(part1, part2);
});

test("accordion is single-open: opening another closes the first", () => {
  const a = skillOccurrenceKey(0, "sql-basics", 1);
  const b = skillOccurrenceKey(1, "sql-basics", 2);
  let open = toggleAccordionKey(null, a);
  assert.equal(open, a);
  open = toggleAccordionKey(open, b);
  assert.equal(open, b);
  open = toggleAccordionKey(open, b);
  assert.equal(open, null);
});

test("only Part 2+ is a continuation", () => {
  assert.equal(isContinuationPart(1, 2), false);
  assert.equal(isContinuationPart(2, 2), true);
  assert.equal(isContinuationPart(1, 1), false);
});

test("partial guidance fires only on material resource overrun", () => {
  // SQL basics: ~5h recommended inside 3.6h basic-scaled allocation.
  const note = partialResourceGuidance(5, 3.6, "video");
  assert.match(note, /Planned ~3\.6h/);
  assert.match(note, /selected chapters\/sections/);
  assert.match(note, /~5h resource, not all of it/);
  assert.equal(partialResourceGuidance(3, 3.6, "video"), "");
  assert.equal(partialResourceGuidance(3.8, 3.6, "video"), "");
  assert.equal(partialResourceGuidance(undefined, 3.6, "video"), "");
});

test("audit: recommended resource fits full skill hours; scaled overruns get guidance", () => {
  // At full estimatedHours no recommended resource overruns (72 skills).
  // Basic-rating scaling (0.6x) creates overruns — every one must
  // produce partial guidance so the UI never presents it unexplained.
  let scaledOverruns = 0;
  for (const skill of SKILLS) {
    const recommended = orderResources(skill.resources, "mixed", {
      experienceBand: "5+",
      rating: "basic",
    })[0];
    if (!recommended?.hours) continue;
    assert.ok(
      recommended.hours <= skill.estimatedHours * 1.1,
      `${skill.id}: recommended ${recommended.hours}h > full ${skill.estimatedHours}h`,
    );
    const scaled = Math.round(skill.estimatedHours * 0.6 * 10) / 10;
    if (recommended.hours > scaled * 1.1) {
      scaledOverruns += 1;
      assert.notEqual(
        partialResourceGuidance(recommended.hours, scaled, recommended.kind),
        "",
        skill.id,
      );
    }
  }
  assert.ok(scaledOverruns > 0, "expected scaled overruns to exist");
});

test("toast has explicit width, not left:50% shrink-to-fit", () => {
  const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
  assert.match(css, /\.undo-toast\{width:min\(92vw,480px\)/);
  assert.match(css, /\.undo-toast\.warning\{width:min\(92vw,560px\);flex-wrap:wrap\}/);
});

test("week row skip action has no legacy top margin gap", () => {
  const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
  assert.match(css, /\.mypath-skill-actions \.today-know\{margin-top:0\}/);
});
