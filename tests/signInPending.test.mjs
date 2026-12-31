import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { signInPendingReducer, SIGN_IN_PENDING_TIMEOUT_MS } =
  require("../node_modules/.cache/devlearn-tests/lib/signInPending.js");

const start = (method) => signInPendingReducer(null, { type: "start", method });

test("closing the Google sheet re-enables the button on return", () => {
  let state = start("google");
  assert.deepEqual(state, { method: "google", leftPage: false });
  // Provider sheet opens: page loses focus/visibility.
  state = signInPendingReducer(state, { type: "left-page" });
  assert.deepEqual(state, { method: "google", leftPage: true });
  // Sheet closed without signing in: page regains focus, busy clears.
  state = signInPendingReducer(state, { type: "returned-to-page" });
  assert.equal(state, null);
});

test("focus before the page ever left does not reset (no double-submit)", () => {
  const state = start("github");
  assert.equal(signInPendingReducer(state, { type: "returned-to-page" }), state);
  // A second start while pending is ignored.
  assert.equal(signInPendingReducer(state, { type: "start", method: "google" }), state);
});

test("back-forward-cache restore resets even without a blur", () => {
  const state = start("google");
  assert.equal(
    signInPendingReducer(state, { type: "returned-to-page", restoredFromCache: true }),
    null,
  );
});

test("safety timeout clears any stuck pending state", () => {
  assert.ok(SIGN_IN_PENDING_TIMEOUT_MS >= 5_000);
  assert.equal(signInPendingReducer(start("google"), { type: "timeout" }), null);
  assert.equal(signInPendingReducer(start("email"), { type: "timeout" }), null);
});

test("email sending ignores focus changes and finishes normally", () => {
  let state = start("email");
  state = signInPendingReducer(state, { type: "left-page" });
  assert.deepEqual(state, { method: "email", leftPage: false });
  assert.equal(signInPendingReducer(state, { type: "returned-to-page" }), state);
  assert.equal(signInPendingReducer(state, { type: "finished", method: "email" }), null);
  // A late finish from a previous attempt must not clear a newer one.
  const newer = start("google");
  assert.equal(signInPendingReducer(newer, { type: "finished", method: "email" }), newer);
});
