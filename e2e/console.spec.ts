import { expect, test, type Page } from "@playwright/test";

/**
 * Console guard (1 Jan 2027): guest pages must load and interact with
 * zero console errors/warnings, zero uncaught page errors, and zero
 * failed or HTTP >= 400 requests.
 *
 * Why: console noise is where real bugs hide first (failed chunks,
 * React warnings, broken third-party scripts), and nobody watches
 * DevTools on every release. This turns "check the console" into a
 * CI gate with the verbatim messages in the failure output.
 *
 * Allowlist policy: ONLY third-party/environment noise may be
 * allowlisted, one entry per pattern with a justification comment.
 * App-origin errors/warnings are never allowlisted — fix the cause.
 */

type Problem = { kind: string; detail: string };

/**
 * Justified third-party/environment noise. Each entry must say why
 * the message is not an app bug. Keep this list empty if possible.
 */
const ALLOWLIST: { pattern: RegExp; why: string }[] = [
  {
    // Plausible's script ignores events from localhost by design and
    // warns about it. CI serves the preview on 127.0.0.1, so this
    // fires on every page in e2e and never on devlearner.co.in.
    // Verified verbatim in CI (PR #147, again PR #152 where the
    // script location was a bundled asset URL): it was the
    // only console message on all six guest pages.
    pattern: /^Ignoring Event: localhost \(/,
    why: "Plausible ignores localhost events; CI-preview-only environment noise",
  },
];

function isAllowlisted(detail: string): boolean {
  return ALLOWLIST.some(({ pattern }) => pattern.test(detail));
}

/** Start collecting console/page/network problems for this page. */
function collectProblems(page: Page): Problem[] {
  const problems: Problem[] = [];
  page.on("console", (message) => {
    if (message.type() !== "error" && message.type() !== "warning") return;
    const location = message.location();
    const where = location.url
      ? ` (${location.url}:${location.lineNumber}:${location.columnNumber})`
      : "";
    problems.push({
      kind: `console.${message.type()}`,
      detail: `${message.text()}${where}`,
    });
  });
  page.on("pageerror", (error) => {
    problems.push({ kind: "pageerror", detail: error.stack ?? error.message });
  });
  page.on("requestfailed", (request) => {
    problems.push({
      kind: "requestfailed",
      detail: `${request.method()} ${request.url()} — ${request.failure()?.errorText ?? "unknown failure"}`,
    });
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;
    problems.push({
      kind: `http-${response.status()}`,
      detail: `${response.request().method()} ${response.url()}`,
    });
  });
  return problems;
}

function expectNoProblems(problems: Problem[], context: string) {
  const real = problems.filter((problem) => !isAllowlisted(problem.detail));
  expect(
    real,
    `Console/network problems on ${context}:\n` +
      real.map((problem) => `  [${problem.kind}] ${problem.detail}`).join("\n"),
  ).toEqual([]);
}

/** Fresh guest: clear storage before app code runs (same as smoke). */
async function freshGuest(page: Page) {
  await page.addInitScript(() => localStorage.clear());
}

/**
 * Let lazy chunks, analytics and the service worker settle so late
 * console messages are captured, without long fixed sleeps.
 */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {
    // Long-lived connections (analytics beacons) can hold networkidle
    // open; the short grace period below still captures late logs.
  });
  await page.waitForTimeout(500);
}

const GUEST_PAGES: { name: string; path: string; heading: RegExp }[] = [
  { name: "landing", path: "/", heading: /Your route, not everyone's roadmap/i },
  { name: "roadmap (guest preview)", path: "/mypath", heading: /Your route, not everyone's roadmap/i },
  { name: "about", path: "/about", heading: /Your route, not everyone's roadmap/i },
  { name: "privacy", path: "/privacy", heading: /Privacy Policy/i },
  { name: "terms", path: "/terms", heading: /Terms of Service/i },
  { name: "sample route", path: "/sample-route", heading: /See a real route/i },
];

for (const { name, path, heading } of GUEST_PAGES) {
  test(`console clean: ${name} (${path})`, async ({ page }) => {
    const problems = collectProblems(page);
    await freshGuest(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
    await settle(page);
    expectNoProblems(problems, `${name} (${path})`);
  });
}

test("console clean: sign-in modal open/close and difference demo toggle", async ({ page }) => {
  const problems = collectProblems(page);
  await freshGuest(page);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Your route, not everyone's roadmap/i }),
  ).toBeVisible();
  await settle(page);

  // Difference demo toggle (landing): both directions.
  const generic = page.getByRole("button", { name: /^Generic roadmap$/i }).first();
  if (await generic.isVisible().catch(() => false)) {
    await generic.click();
    await expect(page.getByText(/boxes, same for everyone/i)).toBeVisible();
    await page.getByRole("button", { name: /^Your route$/i }).first().click();
    await settle(page);
  }

  // Sign-in modal: open, verify providers render, close with Escape.
  // No credentials entered, no provider clicked (no auth network).
  await page.getByRole("button", { name: /Sign in to sync/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Google/i })).toBeVisible();
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await settle(page);

  expectNoProblems(problems, "landing interactions (demo toggle + sign-in modal)");
});
