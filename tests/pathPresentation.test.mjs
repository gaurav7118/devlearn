import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { orderResources, paceHint, roadmapWeeks, speedTipFor, levelLabel, isExperiencedFor } =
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

test("roadmap weeks: each item once in its start week, empty weeks renumbered away", () => {
  const path = {
    weeks: [
      { weekIndex: 0, startDate: "2026-12-07", items: [{ kind: "skill", id: "a", hours: 4 }, { kind: "project", id: "p", hours: 2 }] },
      { weekIndex: 1, startDate: "2026-12-14", items: [{ kind: "project", id: "p", hours: 8 }] },
      { weekIndex: 2, startDate: "2026-12-21", items: [{ kind: "project", id: "p", hours: 4 }, { kind: "skill", id: "b", hours: 4 }] },
    ],
  };
  const weeks = roadmapWeeks(path);
  // Week 1 (index 1) only continued the project, so it disappears and
  // display weeks renumber sequentially.
  assert.deepEqual(weeks.map((week) => week.displayWeek), [1, 2]);
  assert.deepEqual(weeks.map((week) => week.weekIndex), [0, 2]);
  // Project sits once, in its start week, with whole-item hours + brief there.
  assert.deepEqual(weeks[0].items, [
    { kind: "skill", id: "a", hours: 4 },
    { kind: "project", id: "p", hours: 14 },
  ]);
  assert.equal(weeks[0].hours, 18);
  assert.deepEqual(weeks[1].items, [{ kind: "skill", id: "b", hours: 4 }]);
  const allIds = weeks.flatMap((week) => week.items.map((item) => `${item.kind}:${item.id}`));
  assert.equal(new Set(allIds).size, allIds.length); // no duplicates, no part rows
  assert.equal(paceHint(14, 5), "about 3 weeks at your pace");
  assert.equal(paceHint(5, 5), "");
  assert.equal(paceHint(4, 5), "");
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
