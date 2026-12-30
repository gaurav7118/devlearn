import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { resolveWorkspacePage, workspacePagePath, WORKSPACE_PAGES, legacyHashRedirect, encodePagesFallback, pagesFallbackRedirect, shouldUseHistoryBack } =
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

test("remaining sections remain routable and unknown routes show a real 404", () => {
  for (const page of ["knowledge", "review", "settings", "privacy", "terms", "unsubscribed"]) {
    assert.equal(resolveWorkspacePage(`/${page}`), page);
    assert.equal(workspacePagePath(page), `/${page}`);
  }
  assert.equal(resolveWorkspacePage("/nope"), "not-found");
  assert.equal(resolveWorkspacePage("/roadmap/week-3"), "not-found");
  assert.ok(!WORKSPACE_PAGES.includes("roadmap"));
});

test("merged legacy sections redirect to Roadmap and leave the menu", () => {
  for (const page of ["projects", "resources", "interview"]) {
    assert.equal(resolveWorkspacePage(`/${page}`), "mypath");
    assert.equal(workspacePagePath(page), "/mypath");
    assert.ok(!WORKSPACE_PAGES.includes(page));
  }
});

test("old hash bookmarks redirect to clean URLs", () => {
  assert.equal(legacyHashRedirect("#/"), "/");
  assert.equal(legacyHashRedirect("#/mypath"), "/mypath");
  assert.equal(legacyHashRedirect("#/privacy"), "/privacy");
  assert.equal(legacyHashRedirect("#/roadmap"), "/mypath");
  assert.equal(legacyHashRedirect("#/mypath?week=3"), "/mypath?week=3");
  assert.equal(legacyHashRedirect("#/settings", "?from=email"), "/settings?from=email");
  assert.equal(legacyHashRedirect("#/nope"), "/not-found");
});

test("supabase auth fragments are never treated as routes", () => {
  assert.equal(legacyHashRedirect("#access_token=abc&refresh_token=def"), null);
  assert.equal(legacyHashRedirect("#error=access_denied"), null);
  assert.equal(legacyHashRedirect(""), null);
  assert.equal(pagesFallbackRedirect("?code=auth-code"), null);
  assert.equal(pagesFallbackRedirect("", "#access_token=abc"), null);
});

test("github pages fallback round-trips deep links with query and hash", () => {
  assert.equal(encodePagesFallback("/mypath"), "/?/mypath");
  assert.equal(encodePagesFallback("/mypath", "?week=3&tab=a"), "/?/mypath&week=3~and~tab=a");
  assert.equal(pagesFallbackRedirect("?/mypath"), "/mypath");
  assert.equal(pagesFallbackRedirect("?/mypath&week=3~and~tab=a"), "/mypath?week=3&tab=a");
  assert.equal(pagesFallbackRedirect("?/privacy", "#section"), "/privacy#section");
  const encoded = encodePagesFallback("/settings", "?a=1&b=2");
  const [path, search] = encoded.split(/(?=\?)/);
  assert.equal(path, "/");
  assert.equal(pagesFallbackRedirect(search), "/settings?a=1&b=2");
});

test("page labels and document titles cover legal pages", () => {
  const { PAGE_LABELS, documentTitleForPage } =
    require("../node_modules/.cache/devlearn-tests/lib/navigation.js");
  assert.equal(PAGE_LABELS.privacy, "Privacy Policy");
  assert.equal(PAGE_LABELS.terms, "Terms of Service");
  assert.equal(documentTitleForPage("privacy"), "Privacy Policy · DevLearner");
  assert.match(documentTitleForPage("overview"), /^DevLearner/);
});

// Toolbar Back (30 Dec 2026): history back only when this tab has
// an earlier in-app entry; deep links fall back to Home instead of
// leaving the app or trapping the learner.
test("back uses history only with an earlier in-app entry", () => {
  assert.equal(shouldUseHistoryBack({ idx: 2 }), true);
  assert.equal(shouldUseHistoryBack({ idx: 1 }), true);
  assert.equal(shouldUseHistoryBack({ idx: 0 }), false);
  assert.equal(shouldUseHistoryBack(null), false);
  assert.equal(shouldUseHistoryBack(undefined), false);
  assert.equal(shouldUseHistoryBack({}), false);
  assert.equal(shouldUseHistoryBack("back"), false);
});
