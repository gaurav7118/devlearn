import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { orderResources, partLabels, partLabelText, speedTipFor, levelLabel, isExperiencedFor } =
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

const leveled = [
  { title: "Core docs", url: "https://example.com/core", kind: "docs", free: true, level: "core" },
  { title: "Basics video", url: "https://example.com/basics", kind: "video", free: true, hours: 9, level: "basics" },
  { title: "Deep video", url: "https://example.com/deep", kind: "video", free: true, hours: 2, level: "deep" },
  { title: "Untagged video", url: "https://example.com/untagged", kind: "video", free: true, hours: 1 },
];

test("freshers start from basics; experienced get core/deep first, basics last", () => {
  const fresher = orderResources(leveled, "mixed", { experienceBand: "student" });
  assert.equal(fresher[0].title, "Basics video");
  const experienced = orderResources(leveled, "mixed", { experienceBand: "5+" });
  assert.notEqual(experienced[0].level, "basics");
  assert.equal(experienced[experienced.length - 1].title, "Basics video");
  assert.equal(experienced.length, leveled.length); // never hidden
  // Untagged counts as core, so it can be primary for experienced learners.
  assert.equal(experienced[0].title, "Untagged video");
});

test("explicit rating overrides experience band for level ordering", () => {
  // 5+ years but rated this area none -> basics first.
  assert.equal(isExperiencedFor({ experienceBand: "5+", rating: "none" }), false);
  assert.equal(
    orderResources(leveled, "mixed", { experienceBand: "5+", rating: "basic" })[0].title,
    "Basics video",
  );
  // Student who is already strong -> basics demoted.
  assert.equal(isExperiencedFor({ experienceBand: "student", rating: "strong" }), true);
  assert.equal(
    orderResources(leveled, "mixed", { experienceBand: "student", rating: "comfortable" }).at(-1).title,
    "Basics video",
  );
});

test("learning style still orders within a level band", () => {
  const docsFirst = orderResources(leveled, "docs", { experienceBand: "2-5" });
  assert.equal(docsFirst[0].title, "Core docs");
});

test("speed tips: experienced basics fast, fresher code-along, deep at 1x", () => {
  const basics = leveled[1];
  const deep = leveled[2];
  assert.equal(speedTipFor(basics, { experienceBand: "5+" }), "Watch at 1.5–2x");
  assert.match(speedTipFor(basics, { experienceBand: "student" }), /1x, code along/);
  assert.match(speedTipFor(basics, { experienceBand: "student" }), /chapters/);
  assert.match(speedTipFor(deep, { experienceBand: "5+" }), /1x/);
  assert.equal(speedTipFor(leveled[0], { experienceBand: "5+" }), ""); // docs: no tip
  assert.equal(levelLabel(basics, { experienceBand: "5+" }), "Basics refresher");
  assert.equal(levelLabel(basics, { experienceBand: "0-2" }), "Basics");
  assert.equal(levelLabel(deep, {}), "Deep");
  assert.equal(levelLabel(leveled[0], {}), "");
});

test("split skill: one main entry at start week, slim continuations after", () => {
  const { weekItemPresentation } = require("../node_modules/.cache/devlearn-tests/lib/pathPresentation.js");
  const splitPath = {
    weeks: [
      { weekIndex: 3, items: [{ kind: "skill", id: "numpy", hours: 3.4 }, { kind: "project", id: "p", hours: 2 }] },
      { weekIndex: 4, items: [{ kind: "skill", id: "numpy", hours: 4.6 }, { kind: "project", id: "p", hours: 6 }] },
      { weekIndex: 5, items: [{ kind: "skill", id: "solo", hours: 2 }] },
    ],
  };
  const view = weekItemPresentation(splitPath);
  const main = view.get("3:skill:numpy");
  assert.equal(main.role, "main");
  assert.equal(main.totalHours, 8);
  assert.equal(main.firstWeekIndex, 3);
  assert.equal(main.lastWeekIndex, 4);
  const cont = view.get("4:skill:numpy");
  assert.equal(cont.role, "continuation");
  assert.equal(cont.part, 2);
  assert.equal(cont.mainWeekIndex, 3);
  // Projects invert: main entry is the final part (brief + completion).
  assert.equal(view.get("3:project:p").role, "continuation");
  assert.equal(view.get("4:project:p").role, "main");
  assert.equal(view.get("4:project:p").totalHours, 8);
  // Single-week items are main with no span.
  assert.equal(view.get("5:skill:solo").role, "main");
  assert.equal(view.get("5:skill:solo").total, 1);
});
