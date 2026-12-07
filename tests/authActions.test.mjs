import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { signInWithGoogle, signOut } = require("../node_modules/.cache/devlearn-tests/lib/authActions.js");

test("Google sign-in sends the configured redirect URL", async () => {
  let received;
  const auth = { signInWithOAuth: async (options) => { received = options; return { error: null }; }, signOut: async () => ({ error: null }) };
  assert.equal(await signInWithGoogle(auth, "https://example.com/devlearn/"), null);
  assert.deepEqual(received, { provider: "google", options: { redirectTo: "https://example.com/devlearn/" } });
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
