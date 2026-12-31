import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { trackFunnelEventOnce, hasFiredOnceEvent } =
  require("../node_modules/.cache/devlearn-tests/lib/analytics.js");
const { reportError, registerErrorCapture, isErrorCaptureReady, resetErrorQueueForTests } =
  require("../node_modules/.cache/devlearn-tests/lib/errorQueue.js");
const { SKILL_GRAPH } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");
const { buildSamplePlan } =
  require("../node_modules/.cache/devlearn-tests/lib/samplePlan.js");

const fakeStorage = () => {
  const store = new Map();
  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
};

test("funnel once-event: blocked send does not claim the flag, later trigger retries", () => {
  const storage = fakeStorage();
  let plausibleUp = false;
  const sent = [];
  const send = (event) => {
    if (!plausibleUp) return false;
    sent.push(event);
    return true;
  };
  assert.equal(trackFunnelEventOnce("onboarding_completed", { storage, send }), false);
  assert.equal(hasFiredOnceEvent("onboarding_completed", storage), false);
  assert.deepEqual(sent, []);

  plausibleUp = true;
  assert.equal(trackFunnelEventOnce("onboarding_completed", { storage, send }), true);
  assert.equal(hasFiredOnceEvent("onboarding_completed", storage), true);
  assert.deepEqual(sent, ["onboarding_completed"]);

  // Once sent, never again on this device.
  assert.equal(trackFunnelEventOnce("onboarding_completed", { storage, send }), false);
  assert.deepEqual(sent, ["onboarding_completed"]);
});

test("funnel once-event: throwing sender/storage never crash the app", () => {
  const storage = fakeStorage();
  assert.equal(
    trackFunnelEventOnce("path_saved", { storage, send: () => { throw new Error("blocked"); } }),
    false,
  );
  assert.equal(hasFiredOnceEvent("path_saved", storage), false);
  const broken = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
  };
  assert.equal(trackFunnelEventOnce("path_saved", { storage: broken, send: () => true }), true);
});

test("error queue: early errors flush in order after capture registers", () => {
  resetErrorQueueForTests();
  assert.equal(isErrorCaptureReady(), false);
  assert.equal(reportError(new Error("early-1"), "stack-1"), false);
  assert.equal(reportError(new Error("early-2")), false);
  const captured = [];
  const flushed = registerErrorCapture((queued) => captured.push(queued));
  assert.equal(flushed, 2);
  assert.equal(isErrorCaptureReady(), true);
  assert.deepEqual(captured.map((q) => q.error.message), ["early-1", "early-2"]);
  assert.equal(captured[0].componentStack, "stack-1");
  // After init, reports go straight through.
  assert.equal(reportError(new Error("late")), true);
  assert.deepEqual(captured.map((q) => q.error.message), ["early-1", "early-2", "late"]);
  resetErrorQueueForTests();
});

test("error queue: capped before init so a crash loop cannot grow it forever", () => {
  resetErrorQueueForTests();
  for (let i = 0; i < 25; i += 1) reportError(new Error(`boom-${i}`));
  let flushed = 0;
  registerErrorCapture(() => { flushed += 1; });
  assert.equal(flushed, 10);
  resetErrorQueueForTests();
});

test("sample route: example-person wording, named proof projects", () => {
  const sample = buildSamplePlan(SKILL_GRAPH, "2026-12-28T00:00:00.000Z");
  assert.equal(sample.projectTitles.length, sample.path.projectIds.length);
  assert.ok(sample.projectTitles.length > 0);
  assert.ok(sample.projectTitles.every((title) => title.length > 3 && !title.includes("-")));
  const why = sample.whyLines.join("\n");
  assert.ok(!/your ratings/i.test(why), why);
  assert.ok(!/if you already/i.test(why), why);
});

test("sitemap: only indexable pages, no personal /mypath", () => {
  const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  assert.ok(!sitemap.includes("/mypath"));
  // Trailing-slash form: GitHub Pages redirects /page to /page/ and
  // Google indexes the slash version, so the sitemap names it directly.
  for (const path of ["/", "/sample-route/", "/privacy/", "/terms/"]) {
    assert.ok(sitemap.includes(`https://devlearner.co.in${path}<`), path);
  }
});
