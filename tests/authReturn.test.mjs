import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { rememberAuthReturn, clearAuthReturn, consumeAuthReturn, AUTH_RETURN_KEY } =
  require("../node_modules/.cache/devlearn-tests/lib/authReturn.js");

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
    map,
  };
};

test("closing the Google chooser restores the start page and reopens sign-in", () => {
  const storage = fakeStorage();
  rememberAuthReturn("settings", storage, 1_000);
  const decision = consumeAuthReturn(
    "",
    "#error=access_denied&error_code=access_denied&error_description=User+cancelled",
    storage,
    2_000,
  );
  assert.deepEqual(decision, { action: "restore", page: "settings", cancelled: true });
  // Memory consumed: a later reload must not reopen the popup.
  assert.equal(storage.map.has(AUTH_RETURN_KEY), false);
  assert.deepEqual(consumeAuthReturn("", "", storage, 3_000), { action: "none" });
});

test("successful sign-in clears memory and keeps existing landing", () => {
  const storage = fakeStorage();
  rememberAuthReturn("mypath", storage, 1_000);
  assert.deepEqual(
    consumeAuthReturn("", "#access_token=abc&refresh_token=def", storage, 2_000),
    { action: "clear" },
  );
  assert.equal(storage.map.has(AUTH_RETURN_KEY), false);
});

test("auth error without memory still reopens sign-in on current page", () => {
  const storage = fakeStorage();
  assert.deepEqual(
    consumeAuthReturn("?error=server_error", "", storage, 2_000),
    { action: "restore", page: null, cancelled: false },
  );
});

test("stale memory is ignored and plain loads leave memory for sheet-close path", () => {
  const storage = fakeStorage();
  rememberAuthReturn("knowledge", storage, 1_000);
  // Sheet closed without redirect: plain load, popup still open.
  assert.deepEqual(consumeAuthReturn("", "", storage, 2_000), { action: "none" });
  assert.equal(storage.map.has(AUTH_RETURN_KEY), true);
  // Manual popup close clears it.
  clearAuthReturn(storage);
  assert.equal(storage.map.has(AUTH_RETURN_KEY), false);
  // Expired memory does not restore an old page.
  rememberAuthReturn("knowledge", storage, 1_000);
  assert.deepEqual(
    consumeAuthReturn("", "#error=access_denied", storage, 1_000 + 11 * 60_000),
    { action: "restore", page: null, cancelled: true },
  );
});

test("cancelling from Home restores Home (overview), not Roadmap", () => {
  const storage = fakeStorage();
  rememberAuthReturn("overview", storage, 1_000);
  assert.deepEqual(
    consumeAuthReturn("", "#error=access_denied", storage, 2_000),
    { action: "restore", page: "overview", cancelled: true },
  );
});
