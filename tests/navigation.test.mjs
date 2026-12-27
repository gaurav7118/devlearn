import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { resolveWorkspacePage, workspacePagePath, WORKSPACE_PAGES } =
  require("../node_modules/.cache/devlearn-tests/lib/navigation.js");

test("legacy /roadmap route redirects to the single personal Roadmap page", () => {
  assert.equal(resolveWorkspacePage("/roadmap"), "mypath");
  assert.equal(workspacePagePath("roadmap"), "/mypath");
  assert.equal(resolveWorkspacePage("/mypath"), "mypath");
});

test("home aliases resolve to overview and canonicalise to /", () => {
  assert.equal(resolveWorkspacePage("/"), "overview");
  assert.equal(resolveWorkspacePage("/overview"), "overview");
  assert.equal(workspacePagePath("overview"), "/");
});

test("remaining sections remain routable and unknown routes go home", () => {
  for (const page of ["knowledge", "review", "settings", "privacy", "terms"]) {
    assert.equal(resolveWorkspacePage(`/${page}`), page);
    assert.equal(workspacePagePath(page), `/${page}`);
  }
  assert.equal(resolveWorkspacePage("/nope"), null);
  assert.equal(resolveWorkspacePage("/roadmap/week-3"), null);
  assert.ok(!WORKSPACE_PAGES.includes("roadmap"));
});

test("merged legacy sections redirect to Roadmap and leave the menu", () => {
  for (const page of ["projects", "resources", "interview"]) {
    assert.equal(resolveWorkspacePage(`/${page}`), "mypath");
    assert.equal(workspacePagePath(page), "/mypath");
    assert.ok(!WORKSPACE_PAGES.includes(page));
  }
});
