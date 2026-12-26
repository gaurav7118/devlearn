import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { orderResources, partLabels, partLabelText } =
  require("../node_modules/.cache/devlearn-tests/lib/pathPresentation.js");

const resources = [
  { title: "Docs", url: "https://example.com/docs", kind: "docs", free: true },
  { title: "Video", url: "https://example.com/video", kind: "video", free: true },
  { title: "Exercise", url: "https://example.com/ex", kind: "exercise", free: true },
];

test("resources order video-first for video/mixed, docs-first for docs learners", () => {
  assert.equal(orderResources(resources, "videos")[0].kind, "video");
  assert.equal(orderResources(resources, "mixed")[0].kind, "video");
  assert.equal(orderResources(resources, "docs")[0].kind, "docs");
  assert.equal(orderResources(resources, "projects")[0].kind, "exercise");
  // Original array is not mutated.
  assert.equal(resources[0].kind, "docs");
});

test("split skills/projects get Part 1 of N labels, single-week items do not", () => {
  const path = {
    weeks: [
      { weekIndex: 0, items: [{ kind: "skill", id: "a", hours: 4 }, { kind: "project", id: "p", hours: 2 }] },
      { weekIndex: 1, items: [{ kind: "project", id: "p", hours: 8 }] },
      { weekIndex: 2, items: [{ kind: "project", id: "p", hours: 4 }, { kind: "skill", id: "b", hours: 4 }] },
    ],
  };
  const labels = partLabels(path);
  assert.equal(partLabelText(labels.get("0:project:p")), "Part 1 of 3");
  assert.equal(partLabelText(labels.get("1:project:p")), "Continue · Part 2 of 3");
  assert.equal(partLabelText(labels.get("2:project:p")), "Continue · Part 3 of 3");
  assert.equal(labels.get("0:skill:a"), undefined);
  assert.equal(partLabelText(undefined), "");
});
