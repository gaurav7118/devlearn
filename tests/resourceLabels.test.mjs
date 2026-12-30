import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  resourceCreator,
  resourceSource,
  resourceWhyChosen,
  resourceCheckedLabel,
  resourceMetaLine,
} = require("../node_modules/.cache/devlearn-tests/lib/resourceLabels.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");

const video = {
  title: "Git & GitHub Crash Course (freeCodeCamp)",
  url: "https://www.youtube.com/watch?v=mAFoROnOfHs",
  kind: "video",
  free: true,
  hours: 1,
  level: "basics",
  publishedYear: 2025,
  lastChecked: "2026-12",
};
const docs = {
  title: "Python venv docs",
  url: "https://docs.python.org/3/tutorial/venv.html",
  kind: "docs",
  free: true,
  hours: 1,
};

test("resource labels: source is creator when curated, host otherwise", () => {
  assert.equal(resourceCreator(video), "freeCodeCamp");
  assert.equal(resourceSource(video), "freeCodeCamp");
  assert.equal(resourceSource(docs), "Python docs");
  // Parenthetical notes are not creators.
  assert.equal(
    resourceCreator({ ...video, title: "Tutorial (2027) — start 00:05:35" }),
    "",
  );
});

test("resource labels: why-chosen is derived from metadata only", () => {
  assert.match(resourceWhyChosen(video), /Foundations first/);
  assert.match(resourceWhyChosen(docs), /Reference to verify/);
  assert.match(
    resourceWhyChosen({ ...video, level: "deep" }),
    /Deep material/,
  );
  assert.match(
    resourceWhyChosen({ ...video, language: "Hindi" }),
    /Hindi alternative from an Indian creator/,
  );
});

test("resource labels: last-checked shown only when curation recorded it", () => {
  assert.equal(resourceCheckedLabel(video), "checked Dec 2026");
  assert.equal(resourceCheckedLabel(docs), "");
  assert.equal(resourceCheckedLabel({ ...video, lastChecked: "2026-13" }), "");
});

test("resource labels: meta line carries level, source, why, checked, free", () => {
  const line = resourceMetaLine(video, { recommended: true, includeHours: true });
  assert.match(line, /^Recommended · Basics · Video: freeCodeCamp · 2025 · checked Dec 2026 · Why: /);
  assert.match(line, /~1h · free$/);
  // Untagged level defaults to Core and is still labelled; no invented date.
  const docsLine = resourceMetaLine(docs);
  assert.match(docsLine, /^Core · Docs: Python docs · Why: /);
  assert.doesNotMatch(docsLine, /checked/);
  // Context label (e.g. Basics refresher) wins over the plain level.
  assert.match(
    resourceMetaLine(video, { levelLabel: "Basics refresher" }),
    /Basics refresher/,
  );
});

test("resource labels: every graph resource produces a complete meta line", () => {
  const resources = SKILL_GRAPH.skills.flatMap((skill) => skill.resources);
  assert.ok(resources.length > 200);
  for (const resource of resources) {
    const line = resourceMetaLine(resource, { includeHours: true });
    assert.match(line, /^(Basics|Core|Deep) · (Video|Docs|Course|Article|Exercise): /, resource.title);
    assert.match(line, / · Why: .+ · free$/, resource.title);
    assert.equal(resource.free, true, resource.title);
    if (resource.lastChecked) assert.match(line, /checked [A-Z][a-z]{2} \d{4}/, resource.title);
  }
});
