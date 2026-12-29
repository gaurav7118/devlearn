import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { decideLocalOwner } = require("../node_modules/.cache/devlearn-tests/lib/localOwner.js");
const { hasFiredOnceEvent, markOnceEventFired, isWeek2Return } = require("../node_modules/.cache/devlearn-tests/lib/analytics.js");
const { scrubUrl, scrubSentryEvent } = require("../node_modules/.cache/devlearn-tests/lib/sentryScrub.js");
const { emptyProgressSnapshot, hasMeaningfulProgress } = require("../node_modules/.cache/devlearn-tests/lib/progressStorage.js");

test("owner gate: guest/no-stamp data claims smoothly, same owner allowed", () => {
  assert.deepEqual(decideLocalOwner(null, "user-a", true), { kind: "allow", stampOwner: true });
  assert.deepEqual(decideLocalOwner("user-a", "user-a", true), { kind: "allow", stampOwner: false });
  assert.deepEqual(decideLocalOwner("user-a", "user-b", false), { kind: "allow", stampOwner: true });
});

test("owner gate: different owner with local data must prompt, never auto-merge", () => {
  assert.deepEqual(decideLocalOwner("user-a", "user-b", true), { kind: "prompt" });
});

test("meaningful legacy progress detection ignores the empty seed snapshot", () => {
  assert.equal(hasMeaningfulProgress(emptyProgressSnapshot()), false);
  const withNote = emptyProgressSnapshot();
  withNote.notes = [{ id: "n1", title: "t", category: "c", body: "b", date: "today" }];
  assert.equal(hasMeaningfulProgress(withNote), true);
  const withTask = emptyProgressSnapshot();
  withTask.weeks = withTask.weeks.map((week, i) =>
    i === 0 ? { ...week, tasks: week.tasks.map((task, j) => (j === 0 ? { ...task, done: true } : task)) } : week,
  );
  assert.equal(hasMeaningfulProgress(withTask), true);
});

test("funnel once-flag: unclaimed until marked, survives storage failure", () => {
  const store = new Map();
  const storage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  };
  assert.equal(hasFiredOnceEvent("path_saved", storage), false);
  markOnceEventFired("path_saved", storage);
  assert.equal(hasFiredOnceEvent("path_saved", storage), true);
  assert.equal(hasFiredOnceEvent("onboarding_started", storage), false);
  const broken = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
  };
  assert.equal(hasFiredOnceEvent("path_saved", broken), false);
  markOnceEventFired("path_saved", broken);
  assert.equal(hasFiredOnceEvent("path_saved", null), false);
});

test("week-2 return derives from profile age only", () => {
  const now = new Date("2027-01-20T12:00:00Z");
  assert.equal(isWeek2Return("2027-01-13T12:00:00Z", now), true);
  assert.equal(isWeek2Return("2027-01-14T12:00:00Z", now), false);
  assert.equal(isWeek2Return(undefined, now), false);
  assert.equal(isWeek2Return("not-a-date", now), false);
});

test("sentry scrub strips auth tokens from URLs, breadcrumbs, user and extras", () => {
  assert.equal(
    scrubUrl("https://devlearner.co.in/#access_token=secret&refresh_token=secret2"),
    "https://devlearner.co.in/",
  );
  assert.equal(scrubUrl("https://devlearner.co.in/mypath?code=abc#frag"), "https://devlearner.co.in/mypath");
  assert.equal(scrubUrl("/mypath?code=abc"), "/mypath");
  const event = scrubSentryEvent({
    request: {
      url: "https://devlearner.co.in/#access_token=secret",
      query_string: "code=abc",
      headers: { Authorization: "Bearer secret", "User-Agent": "test" },
    },
    breadcrumbs: [{ data: { url: "https://devlearner.co.in/?token=x", from: "/a?x=1", to: "/b#y" } }],
    user: { email: "someone@example.com" },
    extra: { note: "private" },
  });
  assert.equal(event.request.url, "https://devlearner.co.in/");
  assert.equal(event.request.query_string, undefined);
  assert.equal(event.request.headers.Authorization, undefined);
  assert.equal(event.request.headers["User-Agent"], "test");
  assert.equal(event.breadcrumbs[0].data.url, "https://devlearner.co.in/");
  assert.equal(event.breadcrumbs[0].data.from, "/a");
  assert.equal(event.breadcrumbs[0].data.to, "/b");
  assert.equal(event.user, undefined);
  assert.equal(event.extra, undefined);
});

test("sentry init disables default session tracking (error-only)", () => {
  const instrument = readFileSync(
    new URL("../src/instrument.ts", import.meta.url),
    "utf8",
  );
  // BrowserSession is a default integration in @sentry/react; filtering
  // it out stops the per-page-load session envelope so Sentry only
  // sends on errors, as the privacy copy promises.
  assert.match(instrument, /integrations:\s*\(defaultIntegrations\)\s*=>/);
  assert.match(instrument, /integration\.name !== "BrowserSession"/);
});
