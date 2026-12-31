import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { signInWithGoogle, signOut } = require("../node_modules/.cache/devlearn-tests/lib/authActions.js");

test("Google sign-in sends redirect URL and always shows the account chooser", async () => {
  let received;
  const auth = { signInWithOAuth: async (options) => { received = options; return { error: null }; }, signOut: async () => ({ error: null }) };
  assert.equal(await signInWithGoogle(auth, "https://example.com/devlearn/"), null);
  assert.deepEqual(received, { provider: "google", options: { redirectTo: "https://example.com/devlearn/", queryParams: { prompt: "select_account" } } });
});

test("Google sign-in returns provider errors and catches rejected requests", async () => {
  assert.equal(await signInWithGoogle({ signInWithOAuth: async () => ({ error: { message: "OAuth unavailable" } }) }, "/"), "OAuth unavailable");
  assert.equal(await signInWithGoogle({ signInWithOAuth: async () => { throw new Error("Network down"); } }, "/"), "Network down");
});

test("sign-out reports Supabase errors and catches rejected requests", async () => {
  assert.equal(await signOut({ signOut: async () => ({ error: null }) }), null);
  assert.equal(await signOut({ signOut: async () => ({ error: { message: "Sign-out failed" } }) }), "Sign-out failed");
  assert.equal(await signOut({ signOut: async () => { throw new Error("Network down"); } }), "Network down");
});

test("GitHub sign-in uses github provider and friendly not-enabled error", async () => {
  const { signInWithGitHub } = require("../node_modules/.cache/devlearn-tests/lib/authActions.js");
  let received;
  const ok = { signInWithOAuth: async (options) => { received = options; return { error: null }; } };
  assert.equal(await signInWithGitHub(ok, "https://devlearner.co.in/"), null);
  assert.deepEqual(received, { provider: "github", options: { redirectTo: "https://devlearner.co.in/" } });
  const disabled = { signInWithOAuth: async () => ({ error: { message: "Unsupported provider: provider is not enabled" } }) };
  assert.match(await signInWithGitHub(disabled, "/"), /GitHub sign-in is not enabled yet/);
});

test("email magic link validates, trims, redirects, and fails gracefully", async () => {
  const { signInWithEmailMagicLink } = require("../node_modules/.cache/devlearn-tests/lib/authActions.js");
  let received;
  const ok = { signInWithOtp: async (options) => { received = options; return { error: null }; } };
  assert.equal(await signInWithEmailMagicLink(ok, "  Learner@Example.com ", "https://devlearner.co.in/"), null);
  assert.deepEqual(received, { email: "learner@example.com", options: { emailRedirectTo: "https://devlearner.co.in/" } });
  assert.match(await signInWithEmailMagicLink(ok, "not-an-email", "/"), /valid email/);
  const disabled = { signInWithOtp: async () => ({ error: { message: "Email logins are disabled" } }) };
  assert.match(await signInWithEmailMagicLink(disabled, "a@example.com", "/"), /not enabled yet/);
});
