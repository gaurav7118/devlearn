import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { parseSidebarCollapsed, serializeSidebarCollapsed } =
  require("../node_modules/.cache/devlearn-tests/lib/sidebarPreference.js");

test("sidebar collapse preference parses and round-trips", () => {
  assert.equal(parseSidebarCollapsed("1"), true);
  assert.equal(parseSidebarCollapsed("true"), true);
  assert.equal(parseSidebarCollapsed("0"), false);
  assert.equal(parseSidebarCollapsed(null), false);
  assert.equal(parseSidebarCollapsed("junk"), false);
  assert.equal(parseSidebarCollapsed(serializeSidebarCollapsed(true)), true);
  assert.equal(parseSidebarCollapsed(serializeSidebarCollapsed(false)), false);
});
