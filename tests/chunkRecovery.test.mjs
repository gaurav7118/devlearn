import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  isChunkLoadError,
  attemptChunkReload,
  CHUNK_RELOAD_KEY,
  CHUNK_RELOAD_WINDOW_MS,
} = require("../node_modules/.cache/devlearn-tests/lib/chunkRecovery.js");

test("recognises stale-chunk errors across browsers", () => {
  // Chrome, the exact Sentry message from 31 Dec 2026.
  assert.equal(
    isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://devlearner.co.in/assets/MyPathPage-DcQIBPme.js")),
    true,
  );
  // Safari
  assert.equal(isChunkLoadError(new TypeError("Importing a module script failed.")), true);
  // Firefox
  assert.equal(isChunkLoadError(new TypeError("error loading dynamically imported module")), true);
  // Webpack-style name/message
  const named = new Error("Loading chunk 42 failed.");
  named.name = "ChunkLoadError";
  assert.equal(isChunkLoadError(named), true);
  assert.equal(isChunkLoadError("Failed to fetch dynamically imported module: /assets/x.js"), true);
});

test("does not misclassify genuine errors as chunk failures", () => {
  assert.equal(isChunkLoadError(new Error("Cannot read properties of undefined")), false);
  assert.equal(isChunkLoadError(new TypeError("Failed to fetch")), false);
  assert.equal(isChunkLoadError(null), false);
  assert.equal(isChunkLoadError(undefined), false);
  assert.equal(isChunkLoadError({}), false);
});

const fakeStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    map,
  };
};

test("reloads once, then the guard blocks a loop inside the window", () => {
  const storage = fakeStorage();
  let reloads = 0;
  const deps = (now) => ({ storage, now: () => now, reload: () => { reloads += 1; } });

  assert.equal(attemptChunkReload(deps(1_000_000)), true);
  assert.equal(reloads, 1);
  assert.equal(storage.map.get(CHUNK_RELOAD_KEY), "1000000");

  // Chunk still failing right after the reload: no second reload.
  assert.equal(attemptChunkReload(deps(1_000_000 + 5_000)), false);
  assert.equal(reloads, 1);
});

test("a later deploy can recover again after the window expires", () => {
  const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: "1000000" });
  let reloads = 0;
  const later = 1_000_000 + CHUNK_RELOAD_WINDOW_MS + 1;
  assert.equal(
    attemptChunkReload({ storage, now: () => later, reload: () => { reloads += 1; } }),
    true,
  );
  assert.equal(reloads, 1);
});

test("unavailable storage never reloads (cannot prove no loop)", () => {
  const throwing = {
    getItem: () => { throw new Error("denied"); },
    setItem: () => { throw new Error("denied"); },
  };
  let reloads = 0;
  assert.equal(
    attemptChunkReload({ storage: throwing, now: () => 1, reload: () => { reloads += 1; } }),
    false,
  );
  assert.equal(reloads, 0);
});
