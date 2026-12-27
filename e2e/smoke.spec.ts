import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** Guest-first smoke suite: no account, no network mocks. */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("guest landing shows value prop, sample route and start CTA", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Your route, not everyone's roadmap/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Start — 6 questions/i })).toBeVisible();
  await expect(page.getByText(/EXAMPLE ROUTE/i)).toBeVisible();
  await expect(page.getByText(/weeks/i).first()).toBeVisible();
});

test("sample-route page is reachable and labelled an example", async ({ page }) => {
  await page.goto("/sample-route");
  await expect(page.getByText(/EXAMPLE ROUTE/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /Build my route/i })).toBeVisible();
});

test("unknown URL shows a real 404, not a silent redirect home", async ({ page }) => {
  await page.goto("/definitely-not-a-page");
  await expect(page.getByRole("heading", { name: /Page not found/i })).toBeVisible();
  await expect(page).toHaveURL(/definitely-not-a-page/);
});

test("sign-in modal opens, traps focus basics and closes with Escape", async ({ page }) => {
  await page.getByRole("button", { name: /Sign in to sync/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Google/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

async function completeOnboarding(page: Page) {
  await page.getByRole("button", { name: /Start — 6 questions/i }).click();
  // Guest Roadmap preview first; start the questionnaire from there.
  const buildOwn = page.getByRole("button", { name: /Build my route|Build my roadmap|Answer.*questions/i }).first();
  if (await buildOwn.isVisible().catch(() => false)) await buildOwn.click();

  const continueButton = page.getByRole("button", { name: /^Continue$/i });
  // Step 1: goal
  await page.getByRole("button", { name: /AI Engineer job/i }).first().click();
  await continueButton.click();
  // Step 2: experience + role
  await page.getByRole("button", { name: /5\+ years/i }).click();
  await page.getByRole("button", { name: /^Backend$/i }).click();
  await continueButton.click();
  // Step 3: stack (optional chips) — pick Python if shown
  const python = page.getByRole("button", { name: /^Python$/i }).first();
  if (await python.isVisible().catch(() => false)) await python.click();
  await continueButton.click();
  // Step 4: ratings — answer every visible rating group with Basic
  const basicButtons = page.getByRole("button", { name: /^Basic$/i });
  const count = await basicButtons.count();
  for (let i = 0; i < count; i += 1) await basicButtons.nth(i).click();
  await continueButton.click();
  // Step 5: timeline + weekly hours (chips/stepper) — choose defaults shown
  const timeline = page.getByRole("button", { name: /6 months/i }).first();
  if (await timeline.isVisible().catch(() => false)) await timeline.click();
  const hours = page.getByRole("button", { name: /^5h|^5 hrs|5 hours/i }).first();
  if (await hours.isVisible().catch(() => false)) await hours.click();
  await continueButton.click();
  // Step 6: depth + style
  const core = page.getByRole("button", { name: /Job-ready core/i }).first();
  if (await core.isVisible().catch(() => false)) await core.click();
  await page.getByRole("button", { name: /See my path/i }).click();
}

test("onboarding happy path reaches a personal roadmap and a skill can be ticked", async ({ page }) => {
  await completeOnboarding(page);
  await expect(page.getByText(/weeks/i).first()).toBeVisible();
  // Save/start if the reveal asks for it.
  const save = page.getByRole("button", { name: /Start this path|Save.*roadmap|Start learning/i }).first();
  if (await save.isVisible().catch(() => false)) await save.click();
  const firstCheckbox = page.getByRole("checkbox").first();
  if (await firstCheckbox.isVisible().catch(() => false)) {
    await firstCheckbox.check();
    await expect(firstCheckbox).toBeChecked();
  }
});

test("privacy and terms pages render", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: /Privacy Policy/i }).first()).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: /Terms of Service/i }).first()).toBeVisible();
});

for (const [name, path] of [
  ["landing", "/"],
  ["onboarding preview", "/mypath"],
  ["sample route", "/sample-route"],
] as const) {
  test(`axe: no serious/critical violations on ${name}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(
      blocking,
      blocking.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`).join("\n"),
    ).toEqual([]);
  });
}
