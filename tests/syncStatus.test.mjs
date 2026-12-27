import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  isMissingTableError,
  isNetworkSyncError,
  classifyCoreSyncError,
  classifyLegacySyncError,
  combineSyncStatus,
} = require("../node_modules/.cache/devlearn-tests/lib/syncStatus.js");

// The exact PostgREST payload for a table that does not exist yet.
const missingTable = {
  code: "PGRST205",
  details: null,
  hint: null,
  message: "Could not find the table 'public.learner_core_state' in the schema cache",
};

test("missing table is setup-needed, never offline, even if browser reports offline", () => {
  assert.equal(isMissingTableError(missingTable), true);
  assert.equal(classifyCoreSyncError(missingTable, true), "setup-needed");
  assert.equal(classifyCoreSyncError(missingTable, false), "setup-needed");
  assert.equal(
    classifyCoreSyncError(
      { code: "42P01", message: 'relation "public.learner_core_state" does not exist' },
      false,
    ),
    "setup-needed",
  );
});

test("permission denied on an existing table is a sync error, not setup", () => {
  const denied = {
    code: "42501",
    message: "permission denied for table learner_core_state",
  };
  assert.equal(isMissingTableError(denied), false);
  assert.equal(classifyCoreSyncError(denied, true), "error");
});

test("true network failure is offline even when navigator.onLine claims online", () => {
  for (const error of [
    new TypeError("Failed to fetch"),
    new TypeError("Load failed"),
    new TypeError("NetworkError when attempting to fetch resource."),
    { code: "", message: "TypeError: Failed to fetch", details: "", hint: "" },
  ]) {
    assert.equal(isNetworkSyncError(error), true, String(error.message));
    assert.equal(classifyCoreSyncError(error, true), "offline");
    assert.equal(classifyLegacySyncError(error, true), "offline");
  }
});

test("coded server errors are sync issues, not offline", () => {
  const server = { code: "23505", message: "duplicate key value violates unique constraint" };
  assert.equal(isNetworkSyncError(server), false);
  assert.equal(classifyCoreSyncError(server, true), "error");
  assert.equal(classifyLegacySyncError(server, true), "error");
  // No server response + browser offline: offline is the honest label.
  assert.equal(classifyCoreSyncError(new Error("boom"), false), "offline");
  assert.equal(classifyLegacySyncError(new Error("boom"), false), "offline");
  assert.equal(classifyCoreSyncError(new Error("boom"), true), "error");
});

test("combined precedence: setup-needed beats legacy offline and error", () => {
  assert.equal(combineSyncStatus(true, "offline", "setup-needed"), "setup-needed");
  assert.equal(combineSyncStatus(true, "error", "setup-needed"), "setup-needed");
  assert.equal(combineSyncStatus(true, "synced", "setup-needed"), "setup-needed");
});

test("combined precedence: error beats offline, offline beats syncing/synced", () => {
  assert.equal(combineSyncStatus(true, "offline", "error"), "error");
  assert.equal(combineSyncStatus(true, "error", "offline"), "error");
  assert.equal(combineSyncStatus(true, "offline", "synced"), "offline");
  assert.equal(combineSyncStatus(true, "synced", "offline"), "offline");
  assert.equal(combineSyncStatus(true, "syncing", "synced"), "syncing");
  assert.equal(combineSyncStatus(true, "local", "synced"), "syncing");
  assert.equal(combineSyncStatus(true, "synced", "synced"), "synced");
  assert.equal(combineSyncStatus(false, "offline", "setup-needed"), "local");
});
