import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createGoalPlan } = require("../node_modules/.cache/devlearn-tests/lib/date.js");

test("a planned date does not start the learning schedule", () => {
  assert.deepEqual(createGoalPlan("2027-01-04"), {
    startDate: "2027-01-04",
    targetDate: "",
    started: false,
  });
});

test("the estimated end date appears only after explicit confirmation", () => {
  assert.deepEqual(createGoalPlan("2027-01-04", true), {
    startDate: "2027-01-04",
    targetDate: "2027-06-21",
    started: true,
  });
});

test("an empty start date cannot activate the schedule", () => {
  assert.deepEqual(createGoalPlan("", true), {
    startDate: "",
    targetDate: "",
    started: false,
  });
});
