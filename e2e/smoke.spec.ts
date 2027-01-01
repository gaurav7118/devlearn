import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** Guest-first smoke suite: no account, no network mocks. */

test.beforeEach(async ({ page }) => {
  // Clear storage before any app code runs, then load once. The old
  // goto -> clear -> reload sequence raced the test's own navigation
  // (reload landing late interrupted goto("/sample-route") etc.).
  await page.addInitScript(() => localStorage.clear());
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Your route, not everyone's roadmap/i }),
  ).toBeVisible();
});

test("guest landing shows value prop, sample route and start CTA", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Your route, not everyone's roadmap/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Start — 6 questions/i })).toBeVisible();
  // Eyebrow in the sample card; the topbar crumb can carry the same
  // words on other pages, so take the first match.
  await expect(page.getByText("EXAMPLE ROUTE", { exact: true })).toBeVisible();
  await expect(page.getByText(/weeks/i).first()).toBeVisible();
});

test("phase micro-check and I'm-stuck smaller step work without blocking progress", async ({ page }) => {
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path/i }).first();
  await expect(save).toBeVisible();
  await save.click();

  // Roadmap action row (30 Dec 2026 screenshot): buttons must clear
  // the "Why this route fits you" text and not overlap each other.
  const actions = await page.evaluate(() => {
    const row = document.querySelector(".mypath-actions.top");
    const reasons = document.querySelector(".mypath-reasons");
    if (!row) return null;
    const rowBox = row.getBoundingClientRect();
    return {
      marginTop: Number.parseFloat(getComputedStyle(row).marginTop),
      gapBelowReasons: reasons ? rowBox.y - reasons.getBoundingClientRect().bottom : null,
      buttons: [...row.querySelectorAll("button")].map((b) => {
        const r = b.getBoundingClientRect();
        return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
      }),
    };
  });
  expect(actions).not.toBeNull();
  expect(actions!.marginTop).toBeGreaterThanOrEqual(12);
  if (actions!.gapBelowReasons !== null) expect(actions!.gapBelowReasons).toBeGreaterThanOrEqual(12);
  for (let i = 0; i < actions!.buttons.length; i += 1) {
    for (let j = i + 1; j < actions!.buttons.length; j += 1) {
      const a = actions!.buttons[i]; const b = actions!.buttons[j];
      const overlap = a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1;
      expect(overlap).toBe(false);
    }
  }

  // Phase row: one chevron, Phase check lives inside the expanded
  // phase (declutter 2027-01-01), skill list with week labels.
  const phaseToggle = page.locator("button.mypath-phase-main").first();
  await expect(phaseToggle).toBeVisible();
  // Option C: current phase hero opens by default at every width.
  // Either way, end up expanded, and Phase check must live inside
  // the expansion, never outside it.
  if ((await phaseToggle.getAttribute("aria-expanded")) !== "true") {
    await expect(
      page.getByRole("button", { name: /Preview check · See what this phase expects/i }),
    ).toHaveCount(0);
    await phaseToggle.click();
  }
  await expect(phaseToggle).toHaveAttribute("aria-expanded", "true");
  const phaseSkills = page.locator(".phase-skill-list").first();
  await expect(phaseSkills).toBeVisible();
  await expect(phaseSkills.getByText(/Week \d+/).first()).toBeVisible();

  // Micro-check inside the expanded phase: rate all three prompts.
  // Soft state: 0 skills resolved -> Preview check, unmistakable
  // button row with Start pill (affordance fix 1 Jan 2027).
  // Stable locator: the pill text flips Start -> Hide on open, so a
  // locator requiring "Start" in the name can never re-match after
  // the click (PR #162 e2e failure). Assert the pill via accessible
  // name instead, before and after.
  const toggle = page.getByRole("button", { name: /Preview check · See what this phase expects/i }).first();
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAccessibleName(/Start · ~5 min/i);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(toggle).toHaveAccessibleName(/Hide/i);
  await expect(page.getByText(/never blocks your route/i)).toBeVisible();
  // Layout regression (30 Dec 2026): phase-row CSS leaked into the
  // nested prompt <li>s, squeezing prompts into a 28px column with
  // rating buttons beside/over the text. Runs on both projects
  // (Pixel 7 + Desktop Chrome): prompt must be readable width, and
  // ratings must sit below it without overlapping, inside viewport.
  const layout = await page.evaluate(() => {
    const item = document.querySelector(".micro-check-prompts > li");
    const prompt = item?.querySelector("p");
    const ratings = item?.querySelector(".micro-check-ratings");
    if (!item || !prompt || !ratings) return null;
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
    };
    return {
      viewportWidth: window.innerWidth,
      item: box(item),
      prompt: box(prompt),
      ratings: box(ratings),
      buttons: [...ratings.querySelectorAll("button")].map(box),
    };
  });
  expect(layout).not.toBeNull();
  expect(layout!.prompt.width).toBeGreaterThan(200);
  expect(layout!.prompt.width).toBeGreaterThan(layout!.item.width * 0.6);
  expect(layout!.ratings.y).toBeGreaterThanOrEqual(layout!.prompt.bottom - 1);
  expect(layout!.buttons).toHaveLength(3);
  for (const button of layout!.buttons) {
    expect(button.y).toBeGreaterThanOrEqual(layout!.prompt.bottom - 1);
    expect(button.x).toBeGreaterThanOrEqual(0);
    expect(button.right).toBeLessThanOrEqual(layout!.viewportWidth + 1);
  }
  const gotIt = page.getByRole("button", { name: /^Got it$/i });
  await expect(gotIt).toHaveCount(3);
  for (let i = 0; i < 3; i += 1) await gotIt.nth(i).click();
  await page.getByRole("button", { name: /See my next step/i }).click();
  await expect(page.getByText(/Nicely done/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /Retake check/i })).toBeVisible();

  // Axe: the open micro-check introduces no serious/critical violations.
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(
    blocking.map((v) => v.id),
    blocking
      .map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`)
      .join("\n"),
  ).toEqual([]);

  // Collapse the phase again before leaving via bottom nav.
  await phaseToggle.click();
  await expect(page.locator(".phase-skill-list")).toHaveCount(0);

  // I'm stuck on Today: smaller steps appear, dismiss returns to plan.
  // Sidebar (desktop) and bottom nav (mobile) both carry "Home";
  // click the one this viewport shows. filter({visible}) + click
  // auto-waits, unlike an isVisible() loop that can click nothing
  // if the nav is still rendering.
  await page
    .getByRole("button", { name: /^Home$/i })
    .filter({ visible: true })
    .first()
    .click();
  const stuck = page.getByRole("button", { name: /stuck — smaller step/i }).first();
  await expect(stuck).toBeVisible();
  await stuck.click();
  await expect(page.getByText(/Take a 15-minute slice/i)).toBeVisible();
  await expect(page.getByText(/Build the tiniest version/i)).toBeVisible();
  await page.getByRole("button", { name: /Back to my plan/i }).click();
  await expect(page.getByText(/Take a 15-minute slice/i)).toBeHidden();
});

test("shareable route/proof card: preview, copy fallback, download, escape", async ({ page }) => {
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path/i }).first();
  await expect(save).toBeVisible();
  await save.click();

  // Roadmap entry point (saved route) opens an honest preview:
  // zero progress reads "route ready", never fake shipped proof.
  const entry = page.getByRole("button", { name: /Share route card/i }).first();
  await expect(entry).toBeVisible();
  await expect
    .poll(async () => (await entry.boundingBox())?.height ?? 0)
    .toBeGreaterThanOrEqual(44);
  await entry.click();
  const dialog = page.getByRole("dialog", { name: /Your route card/i });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/My route is ready/i)).toBeVisible();
  await expect(dialog.getByText(/AI Engineer job/i)).toBeVisible();
  await expect(dialog.getByText(/hrs\/week/i).first()).toBeVisible();
  await expect(dialog.getByText(/no name or email/i)).toBeVisible();

  // Copy fallback: stub clipboard, assert UTM link is what gets copied.
  await page.evaluate(() => {
    const w = window as unknown as { __copied?: string };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => { w.__copied = text; } },
    });
  });
  await dialog.getByRole("button", { name: /Copy text \+ link/i }).click();
  await expect(dialog.getByText(/Copied — paste it anywhere/i)).toBeVisible();
  const copied = await page.evaluate(
    () => (window as unknown as { __copied?: string }).__copied ?? "",
  );
  expect(copied).toContain("utm_source=proof_card");
  expect(copied).toContain("utm_campaign=route_card");

  // Download produces the PNG card image.
  const downloadPromise = page.waitForEvent("download");
  await dialog.getByRole("button", { name: /Download image/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("devlearner-route-card.png");
  await expect(dialog.getByText(/Image downloaded/i)).toBeVisible();

  // Axe: open preview introduces no serious/critical violations.
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(
    blocking.map((v) => v.id),
    blocking
      .map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`)
      .join("\n"),
  ).toEqual([]);

  // Escape closes and returns to the roadmap.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  // Dashboard entry point: one tap from Home's Today card.
  // Sidebar (desktop) and bottom nav (mobile) both carry "Home";
  // click the one this viewport shows. filter({visible}) + click
  // auto-waits, unlike an isVisible() loop that can click nothing
  // if the nav is still rendering.
  await page
    .getByRole("button", { name: /^Home$/i })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page.getByRole("button", { name: /Share route card/i }).first()).toBeVisible();
});

test("sample-route page is reachable and labelled an example", async ({ page }) => {
  await page.goto("/sample-route");
  await expect(page).toHaveURL(/\/sample-route$/);
  await expect(page.getByText("EXAMPLE ROUTE", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Build my route/i }).first()).toBeVisible();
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
  // Guest Roadmap preview first (lazy chunk — wait for it, isVisible()
  // does not); start the questionnaire from there.
  const buildOwn = page.getByRole("button", { name: /Build my route — 6 questions/i }).first();
  await expect(buildOwn).toBeVisible();
  await buildOwn.click();

  const continueButton = page.getByRole("button", { name: /^Continue$/i });
  // Step 1: goal (title from SKILL_GRAPH.goals)
  const goal = page.getByRole("button", { name: /AI Engineer job/i });
  await expect(goal).toBeVisible();
  await goal.click();
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
  // Step 2: experience + role
  await page.getByRole("button", { name: /5\+ years/i }).click();
  await page.getByRole("button", { name: /^Backend$/i }).click();
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
  // Step 3: stack (optional chips) — pick Python
  await page.getByRole("button", { name: /^Python$/i }).first().click();
  await continueButton.click();
  // Step 4: ratings — answer every visible rating group with Basic
  const basicButtons = page.getByRole("button", { name: /^Basic$/i });
  await expect(basicButtons.first()).toBeVisible();
  const count = await basicButtons.count();
  for (let i = 0; i < count; i += 1) await basicButtons.nth(i).click();
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
  // Step 5: timeline + weekly hours — nothing is pre-chosen
  await page.getByRole("button", { name: /^6 months$/i }).click();
  await page.getByRole("button", { name: /^5 hrs\/week$/i }).click();
  await expect(continueButton).toBeEnabled();
  await continueButton.click();
  // Step 6: depth (style defaults to Mixed)
  await page.getByRole("button", { name: /Job-ready core/i }).click();
  const seePath = page.getByRole("button", { name: /See my path/i });
  await expect(seePath).toBeEnabled();
  await seePath.click();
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

test("onboarding next step scrolls back to top", async ({ page }) => {
  await page.getByRole("button", { name: /Start — 6 questions/i }).click();
  const buildOwn = page.getByRole("button", { name: /Build my route — 6 questions/i }).first();
  await expect(buildOwn).toBeVisible();
  await buildOwn.click();
  await page.getByRole("button", { name: /AI Engineer job/i }).click();
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.getByRole("button", { name: /^Continue$/i }).click();
  await expect(page.getByText(/Question 2 of/i)).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(50);
});

test("privacy and terms pages render", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: /Privacy Policy/i }).first()).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: /Terms of Service/i }).first()).toBeVisible();
});

for (const [name, path, heading] of [
  ["landing", "/", /Your route, not everyone's roadmap/i],
  ["onboarding preview", "/mypath", /Your route, not everyone's roadmap/i],
  ["sample route", "/sample-route", /See a real route/i],
] as const) {
  test(`axe: no serious/critical violations on ${name}`, async ({ page }) => {
    await page.goto(path);
    // Scan only once this page (not the previous one) is on screen.
    await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/$" : `${path}$`}`));
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(
      blocking,
      blocking
        .map(
          (v) =>
            `${v.id}: ${v.help} (${v.nodes.length} nodes)\n` +
            v.nodes.map((node) => `  ${node.html}`).join("\n"),
        )
        .join("\n"),
    ).toEqual([]);
  });
}

test("landing difference demo toggles generic vs route and missed week", async ({ page }) => {
  await expect(page.getByText(/A route that knows where you're starting from/)).toBeVisible();
  await expect(page.getByText(/Free · No sign-up needed/)).toBeVisible();
  await expect(page.getByText(/Your route: 30 skills, 8 skipped/)).toBeVisible();
  await page.getByRole("button", { name: /^Generic roadmap$/ }).click();
  await expect(page.getByText(/Generic roadmap: 120 boxes, same for everyone/)).toBeVisible();
  await page.getByRole("button", { name: /^Your route$/ }).click();
  await page.getByRole("button", { name: /What if I miss a week\?/ }).click();
  await expect(page.getByText(/no catching-up debt/)).toBeVisible();
});

test("sample route shows the phase timeline", async ({ page }) => {
  await page.goto("/sample-route");
  const timeline = page.getByRole("list", { name: /Route phases in order/i });
  await expect(timeline).toBeVisible();
  await expect(timeline.getByRole("listitem")).toHaveCount(7);
});

test("long-tail SEO pages show pace table and honest sections", async ({ page }) => {
  await page.goto("/ai-engineer-roadmap-for-working-developers");
  await expect(
    page.getByRole("heading", { name: /AI Engineer roadmap for working developers/i }),
  ).toBeVisible();
  await expect(page.getByText(/3 hrs\/week: \d+ weeks/).first()).toBeVisible();
  await expect(page.getByText(/8 hrs\/week: \d+ weeks/).first()).toBeVisible();
  await expect(page.getByText(/A route that knows where you're starting from/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Build my route/i }).first()).toBeVisible();

  await page.goto("/frontend-to-ai-engineer-roadmap-india");
  await expect(
    page.getByRole("heading", { name: /Frontend to AI Engineer roadmap for India/i }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /Free resources, including Indian creators/i })).toBeVisible();
  await expect(page.getByText(/Hindi alternative available|Hinglish alternative available/).first()).toBeVisible();
});

test("mobile toolbar controls do not overlap and bottom nav is opaque", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sample-route");
  const back = page.getByRole("button", { name: /^Back$/i });
  const theme = page.getByRole("button", { name: /Switch to (light|dark) theme/i });
  const signIn = page.getByRole("button", { name: /Sign in to sync/i });
  await expect(back).toBeVisible();
  const boxes = await Promise.all([back, theme, signIn].map((locator) => locator.boundingBox()));
  for (const box of boxes) {
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  }
  const [backBox, themeBox, signInBox] = boxes as NonNullable<(typeof boxes)[number]>[];
  expect(backBox.x + backBox.width).toBeLessThanOrEqual(themeBox.x);
  expect(themeBox.x + themeBox.width).toBeLessThanOrEqual(signInBox.x);
  const navBackground = await page
    .locator(".mobile-bottom-nav")
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  // Opaque surface token: rgb(...) with no alpha channel.
  expect(navBackground).toMatch(/^rgb\(/);
});

test("mobile toolbar shows brand left, icon-only back, opaque topbar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sample-route");
  const brand = page.getByRole("button", { name: /About DevLearner/i });
  const back = page.getByRole("button", { name: /^Back$/i });
  const theme = page.getByRole("button", { name: /Switch to (light|dark) theme/i });
  const signIn = page.getByRole("button", { name: /Sign in to sync/i });
  await expect(brand).toBeVisible();
  // Subpage at 390px: wordmark yields so Back stays whole (mark only).
  await expect(brand.locator("strong")).toBeHidden();
  const boxes = await Promise.all(
    [brand, back, theme, signIn].map((locator) => locator.boundingBox()),
  );
  for (const box of boxes) {
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  }
  const [brandBox, backBox, themeBox, signInBox] =
    boxes as NonNullable<(typeof boxes)[number]>[];
  expect(brandBox.x + brandBox.width).toBeLessThanOrEqual(backBox.x);
  expect(backBox.x + backBox.width).toBeLessThanOrEqual(themeBox.x);
  expect(themeBox.x + themeBox.width).toBeLessThanOrEqual(signInBox.x);
  // Decorative glow must not bleed through the toolbar: opaque surface.
  const topbarBackground = await page
    .locator(".topbar")
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(topbarBackground).toMatch(/^rgb\(/);
  // Icon-only Back: no text, 44px tap target, real history back
  // (beforeEach loaded Home, then this test navigated here).
  await expect(back).toHaveText("");
  expect(backBox.width).toBeGreaterThanOrEqual(44);
  expect(backBox.height).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole("heading", { name: /Your route, not everyone's roadmap/i }),
  ).toBeVisible();
});

test("returning learner: no zero stats, brand reaches About, route untouched", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path|Save.*roadmap|Start learning/i }).first();
  if (await save.isVisible().catch(() => false)) await save.click();
  // Navigate via the bottom nav, not goto: beforeEach clears storage
  // on every page load, which would wipe the just-saved route.
  await page.getByRole("button", { name: /^Home$/i }).click();
  // Fresh route: encouraging next step instead of 0% / 0 done / 0 projects.
  await expect(page.getByText(/today's first session below is the whole job/i)).toBeVisible();
  await expect(page.getByText(/^0%$/)).toHaveCount(0);
  await expect(page.getByText(/0 done/)).toHaveCount(0);
  // Density pass: no big Weekly target card. On phone (no sidebar)
  // the fact survives as a compact one-line strip, not a tile.
  await expect(page.locator(".stats-grid .stat-card")).toHaveCount(0);
  const weeklyStrip = page.locator(".weekly-target-strip");
  await expect(weeklyStrip).toBeVisible();
  await expect(weeklyStrip).toContainText("Weekly target");
  const stripBox = await weeklyStrip.boundingBox();
  expect(stripBox).not.toBeNull();
  expect(stripBox!.width).toBeGreaterThan(320);
  expect(stripBox!.height).toBeLessThanOrEqual(56);
  // No duplicate "Saved on this device" strip; header carries sync.
  await expect(page.locator(".local-notice")).toHaveCount(0);
  // Export left the topbar (30 Dec 2026); it lives in Settings.
  await expect(page.locator(".topbar .export-btn")).toHaveCount(0);
  // Overview keeps the full wordmark; brand tap reaches the landing
  // promise and the saved route stays put.
  const brand = page.getByRole("button", { name: /About DevLearner/i });
  await expect(brand.locator("strong")).toBeVisible();
  await expect(brand).toContainText("DevLearner");
  await brand.click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(
    page.getByRole("heading", { name: /Your route, not everyone's roadmap/i }),
  ).toBeVisible();
  await expect(page.getByText(/saved route stays exactly as it is/i)).toBeVisible();
  await page.getByRole("button", { name: /Back to my route/i }).first().click();
  await expect(page.getByText(/today's first session below is the whole job/i)).toBeVisible();
});

// CSS consistency audit (30 Dec 2026): nested lists/briefs keep
// their own styles inside Roadmap weeks, buttons share one height
// and radius across pages, example-route links flow inline, and
// the light theme teal token is the darkened AA value.
test("css consistency: nested components and shared button sizes", async ({ page }) => {
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path/i }).first();
  await expect(save).toBeVisible();
  await save.click();

  // Roadmap action buttons: unified 44px minimum height.
  const roadmapButton = page.locator(".mypath-actions.top button").first();
  await expect(roadmapButton).toBeVisible();
  const roadmapBox = await roadmapButton.boundingBox();
  expect(roadmapBox!.height).toBeGreaterThanOrEqual(44);

  // Expanded skill resources keep their own margin/padding inside a
  // week (the week list rule used to override both).
  await page.locator(".mypath-skill-head").first().click();
  const resources = page.locator(".mypath-week .mypath-resources").first();
  await expect(resources).toBeVisible();
  const resourceStyle = await resources.evaluate((el) => {
    const style = getComputedStyle(el);
    return { marginTop: style.marginTop, paddingLeft: style.paddingLeft };
  });
  expect(resourceStyle).toEqual({ marginTop: "2px", paddingLeft: "0px" });

  // Project brief lists keep bullets and inline labels, exactly like
  // the interview-prep brief (project-head CSS used to leak in).
  await page.locator(".mypath-project-head").first().click();
  const briefList = page.locator(".mypath-project .mypath-brief ul").first();
  await expect(briefList).toBeVisible();
  const briefStyle = await briefList.evaluate((el) => ({
    listStyleType: getComputedStyle(el).listStyleType,
    labelDisplay: getComputedStyle(el.parentElement!.querySelector("p b")!).display,
  }));
  expect(briefStyle.listStyleType).toBe("disc");
  expect(briefStyle.labelDisplay).toBe("inline");

  // Example-route links flow inline (global nav grid used to stack
  // them) and the hero CTA shares the unified radius/height.
  await page.goto("/sample-route");
  const routesDisplay = await page
    .locator(".sample-plan-routes")
    .evaluate((el) => getComputedStyle(el).display);
  expect(routesDisplay).toBe("block");
  const cta = page.locator(".primary-btn.guest-cta").first();
  await expect(cta).toBeVisible();
  const ctaStyle = await cta.evaluate((el) => {
    const style = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, radius: style.borderTopLeftRadius };
  });
  expect(ctaStyle.height).toBeGreaterThanOrEqual(44);
  expect(ctaStyle.radius).toBe("10px");

  // Light theme teal is the AA-darkened token, not the dark-theme one.
  await page.getByRole("button", { name: /Switch to light theme/i }).click();
  const teal = await page
    .locator(".app-shell")
    .evaluate((el) => getComputedStyle(el).getPropertyValue("--dl-teal").trim());
  expect(teal).toBe("#0f766e");

  // App icons: cache-busted v2 assets are generated into the build
  // and served (apple-touch, manifest sizes, maskable, OG).
  for (const path of [
    "/apple-touch-icon-v2.png",
    "/icon-180-v2.png",
    "/icon-192-v2.png",
    "/icon-512-v2.png",
    "/icon-maskable-192-v2.png",
    "/icon-maskable-512-v2.png",
    "/og-image-v2.png",
    "/devlearn-icon-v2.svg",
  ]) {
    const response = await page.request.get(path);
    expect(response.status(), path).toBe(200);
    expect((await response.body()).length, path).toBeGreaterThan(500);
  }
});


// Production verification (30 Dec 2026): light theme had white
// cards/header on a black page canvas, dark heading on black and a
// low-contrast subtitle. Light tokens lived only on .app-shell
// while <html>/<body> stayed dark. Assert the whole canvas goes
// light, heading/subtitle contrast is AA, and dark restores.
test("light theme: light canvas and AA heading/subtitle contrast", async ({ page }) => {
  const probe = async () => {
    // About is lazy-loaded: on mobile the click can land while the
    // Suspense fallback has replaced the page and no <h1> exists yet,
    // so wait for the real elements instead of probing a transition.
    await expect(page.locator(".app-shell")).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(
      page.locator(".guest-lede, .page-intro p, .welcome-row p").first(),
    ).toBeVisible();
    return page.evaluate(() => {
      const rgb = (value: string) => value.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
      const luminance = (value: string) => {
        const [r, g, b] = rgb(value).map((channel) => {
          const c = channel / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const contrast = (a: string, b: string) => {
        const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
      };
      const shell = document.querySelector(".app-shell");
      const heading = document.querySelector("h1");
      const subtitle = document.querySelector(".guest-lede, .page-intro p, .welcome-row p");
      if (!shell || !heading || !subtitle) {
        throw new Error(
          `light-theme probe: missing element (shell=${Boolean(shell)}, ` +
            `h1=${Boolean(heading)}, subtitle=${Boolean(subtitle)}) at ${location.pathname}`,
        );
      }
      const shellBg = getComputedStyle(shell).backgroundColor;
      return {
        htmlTheme: document.documentElement.dataset.theme,
        bodyBg: getComputedStyle(document.body).backgroundColor,
        shellBg,
        headingColor: getComputedStyle(heading).color,
        headingContrast: contrast(getComputedStyle(heading).color, shellBg),
        subtitleContrast: contrast(getComputedStyle(subtitle).color, shellBg),
      };
    });
  };

  // Dark default unchanged.
  const dark = await probe();
  expect(dark.bodyBg).toBe("rgb(11, 18, 32)");

  await page.getByRole("button", { name: /Switch to light theme/i }).click();
  const light = await probe();
  expect(light.htmlTheme).toBe("light");
  expect(light.bodyBg).toBe("rgb(243, 246, 250)");
  expect(light.shellBg).toBe("rgb(243, 246, 250)");
  expect(light.headingColor).toBe("rgb(23, 37, 56)");
  expect(light.headingContrast).toBeGreaterThanOrEqual(4.5);
  expect(light.subtitleContrast).not.toBeNull();
  expect(light.subtitleContrast!).toBeGreaterThanOrEqual(4.5);

  // Same on another page (in-app navigation keeps the theme).
  await page.getByRole("button", { name: "About", exact: true }).last().click();
  await expect(page.locator(".about-page h1")).toBeVisible();
  const about = await probe();
  expect(about.bodyBg).toBe("rgb(243, 246, 250)");
  expect(about.shellBg).toBe("rgb(243, 246, 250)");
  expect(about.headingContrast).toBeGreaterThanOrEqual(4.5);

  // Back to dark restores the dark canvas.
  await page.getByRole("button", { name: /Switch to dark theme/i }).click();
  const restored = await probe();
  expect(restored.htmlTheme).toBe("dark");
  expect(restored.bodyBg).toBe("rgb(11, 18, 32)");
});


// Signed-in-like toolbar fit (30 Dec 2026 iPhone screenshots): with
// a saved route the toolbar carries brand, theme, sync pill,
// sign-in/out (Export removed from the topbar); Export clipped on
// Home. Local viewer is the widest case ("Saved on device" pill +
// labelled Export + Sign in). Assert fit at 360/390/430 on both
// Roadmap (with Back) and Home (with wordmark yielding).
test("mobile toolbar fits signed-in-like state at 360-430px", async ({ page }) => {
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path/i }).first();
  await expect(save).toBeVisible();
  await save.click();
  // Home first: the workspace picks up the saved profile there, so
  // the local-viewer toolbar (sync indicator + Sign in) renders.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /^Home$/i }).first().click();
  await expect(page.locator(".topbar .export-btn")).toHaveCount(0);
  // Sync status: compact coloured indicator, no text pill, but the
  // state is named for assistive tech / tooltip.
  const syncIndicator = page.locator(".sync-pill.sync-indicator");
  await expect(syncIndicator).toBeVisible();
  await expect(syncIndicator).toHaveText("");
  expect(await syncIndicator.getAttribute("aria-label")).toBeTruthy();
  const syncBox = await syncIndicator.boundingBox();
  expect(syncBox!.width).toBeLessThanOrEqual(44);

  const assertToolbarFits = async (width: number) => {
    await page.setViewportSize({ width, height: 844 });
    // Measure with final font metrics: a pre-font-swap measurement
    // can pass a toolbar that overflows once Manrope/DM Sans land
    // (the 360px auth-action overflow behind the #106 e2e flake).
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    const fit = await page.evaluate(() => {
      const topbar = document.querySelector(".topbar")!;
      const children = [...topbar.querySelectorAll<HTMLElement>(
        ".toolbar-brand, .back-to-home, .theme-toggle, .sync-pill, .auth-action",
      )].filter((el) => el.offsetParent !== null || el.getBoundingClientRect().width > 0);
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        boxes: children.map((el) => {
          const r = el.getBoundingClientRect();
          return { cls: el.className, x: r.x, right: r.right, width: r.width };
        }),
      };
    });
    expect(fit.scrollWidth, `no horizontal scroll at ${width}`).toBeLessThanOrEqual(fit.innerWidth);
    for (const box of fit.boxes) {
      expect(box.x, `${box.cls} left at ${width}`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${box.cls} right at ${width}`).toBeLessThanOrEqual(width);
      expect(box.width, `${box.cls} visible at ${width}`).toBeGreaterThan(0);
    }
  };

  for (const width of [360, 390, 430]) await assertToolbarFits(width); // Home, with wordmark
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /^Roadmap$/i }).first().click();
  await expect(page.locator(".back-to-home")).toBeVisible();
  for (const width of [360, 390, 430]) await assertToolbarFits(width); // Roadmap, with Back
  // Export is still reachable with a clear label: More > Settings.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /^More$/i }).click();
  await page.getByRole("button", { name: /^Settings$/i }).click();
  await expect(page.getByRole("button", { name: /Export backup/i }).first()).toBeVisible();
});

// UI/UX guidelines pass (31 Dec 2026): sample/SEO pages carry the
// primary CTA + trust strip near the top (not only after phases
// and FAQs), and footer / example-route links meet the 44px
// touch-target floor (Apple HIG / WCAG 2.2 target size).
test("guidelines: top CTA, trust strip and 44px targets on sample route", async ({ page }) => {
  await page.goto("/sample-route");
  const ctas = page.locator(".sample-plan .primary-btn.guest-cta");
  await expect(ctas).toHaveCount(2);
  const topCta = ctas.first();
  await expect(topCta).toBeVisible();
  await expect(page.getByText(/Free resources — no course to sell/i)).toBeVisible();
  await expect(page.getByText(/No sign-up needed/i).first()).toBeVisible();
  // Top CTA sits above the phase timeline and FAQ, not below them.
  const positions = await page.evaluate(() => {
    const cta = document.querySelector(".sample-plan-cta-top");
    const timeline = document.querySelector(".sample-phase-timeline");
    const faq = document.querySelector(".sample-plan-faq");
    if (!cta || !timeline || !faq) return null;
    return {
      cta: cta.getBoundingClientRect().top + window.scrollY,
      timeline: timeline.getBoundingClientRect().top + window.scrollY,
      faq: faq.getBoundingClientRect().top + window.scrollY,
    };
  });
  expect(positions).not.toBeNull();
  expect(positions!.cta).toBeLessThan(positions!.timeline);
  expect(positions!.cta).toBeLessThan(positions!.faq);
  const ctaBox = await topCta.boundingBox();
  expect(ctaBox!.height).toBeGreaterThanOrEqual(48);
  // Footer links and example-route links: >=44px tall targets.
  for (const selector of [".footer-link", ".sample-plan-routes a"]) {
    const heights = await page.locator(selector).evaluateAll((els) =>
      els
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => el.getBoundingClientRect().height),
    );
    expect(heights.length, selector).toBeGreaterThan(0);
    for (const height of heights) expect(height, selector).toBeGreaterThanOrEqual(44);
  }
  // No horizontal overflow introduced at phone width.
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("density: Home/Roadmap strips and compact rows on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path/i }).first();
  await expect(save).toBeVisible();
  await save.click();

  // Roadmap: one stat strip (~48-64px), compact closed phase rows,
  // and only the header carries "Sign in to sync".
  const headline = page.locator(".mypath-headline");
  await expect(headline).toBeVisible();
  const headlineBox = await headline.boundingBox();
  expect(headlineBox!.height).toBeLessThanOrEqual(72);
  // Desktop Roadmap summary (1 Jan 2027): strip answers week/next/%/
  // finish, current phase opens by default, closed rows stay compact
  // with week-span + hours meta and no empty 0% track noise.
  const nextStrip = page.locator(".mypath-next-strip");
  await expect(nextStrip).toBeVisible();
  await expect(nextStrip).toContainText(/Week 1 of \d+/);
  await expect(nextStrip).toContainText(/Next:/);
  await expect(nextStrip).toContainText(/0% done/);
  await expect(nextStrip).toContainText(/Finish ~/);
  const currentPhase = page.locator(".mypath-phases > li.phase-hero");
  await expect(currentPhase.locator(".phase-hero-eyebrow")).toContainText(/Current phase · Weeks? \d+/);
  await expect(currentPhase.locator(".phase-expanded")).toBeVisible();
  await expect(currentPhase.locator("button.mypath-phase-main")).toHaveAttribute("aria-expanded", "true");
  // Next skill highlighted inside the hero, rows actionable.
  await expect(currentPhase.locator(".phase-skill-next-tag")).toHaveText("Next");
  await expect(currentPhase.locator(".phase-skill-row").first()).toBeVisible();
  // Learner can still collapse it; reopening works too.
  await currentPhase.locator("button.mypath-phase-main").click();
  await expect(currentPhase.locator(".phase-expanded")).toHaveCount(0);
  const phaseRow = page.locator(".mypath-phases > li").nth(1);
  await expect(phaseRow).toBeVisible();
  const phaseBox = await phaseRow.boundingBox();
  expect(phaseBox!.height).toBeLessThanOrEqual(60);
  await expect(phaseRow.locator(".mypath-phase-meta")).toContainText(/Weeks? \d+/);
  await expect(phaseRow.locator(".phase-dots")).toBeVisible();
  await expect(phaseRow.locator(".mypath-phase-track")).toHaveCount(0);
  // Expanding a non-current phase shows the same skill rows.
  await phaseRow.locator("button.mypath-phase-main").click();
  await expect(phaseRow.locator(".phase-skill-row").first()).toBeVisible();
  await phaseRow.locator("button.mypath-phase-main").click();
  await expect(page.getByRole("button", { name: /Sign in to sync/i })).toHaveCount(1);

  // Home: weekly target lives in the sidebar goal row only; the
  // phone strip and the old stat tiles are gone at desktop width.
  await page.getByRole("button", { name: /^Home$/i }).filter({ visible: true }).first().click();
  await expect(page.locator(".goal-card")).toContainText("Weekly learning goal");
  await expect(page.locator(".weekly-target-strip")).toBeHidden();
  await expect(page.locator(".stats-grid")).toHaveCount(0);
  await expect(page.locator(".local-notice")).toHaveCount(0);
  // Quote is a strip: no border, short.
  const quote = page.locator(".daily-quote");
  await expect(quote).toBeVisible();
  const quoteStyle = await quote.evaluate((el) => {
    const style = getComputedStyle(el);
    return { borderTopWidth: style.borderTopWidth, height: el.getBoundingClientRect().height };
  });
  expect(quoteStyle.borderTopWidth).toBe("0px");
  expect(quoteStyle.height).toBeLessThanOrEqual(64);
  // Skill card: More + stuck share one actions row; named skip is
  // demoted below resources (clarity 2027-01-01), targets >=44px.
  const actions = page.locator(".today-skill-actions").first();
  await expect(actions).toBeVisible();
  const actionBoxes = await actions.evaluate((el) => {
    const card = el.closest(".today-focus > li");
    const skip = card?.querySelector(".today-skip-skill")?.getBoundingClientRect();
    const stuck = el.querySelector(".stuck-toggle")?.getBoundingClientRect();
    const cardBox = card?.getBoundingClientRect();
    return skip && stuck && cardBox
      ? { skipY: skip.y, stuckY: stuck.y, skipH: skip.height, stuckH: stuck.height, cardH: cardBox.height }
      : null;
  });
  expect(actionBoxes).not.toBeNull();
  expect(actionBoxes!.skipY).toBeGreaterThan(actionBoxes!.stuckY);
  expect(actionBoxes!.skipH).toBeGreaterThanOrEqual(44);
  expect(actionBoxes!.stuckH).toBeGreaterThanOrEqual(44);
  expect(actionBoxes!.cardH).toBeLessThanOrEqual(275);

  // Phone: More + stuck on ONE row, targets >=44px, and the
  // skipped rationale is stated once, not repeated per item.
  await page.setViewportSize({ width: 390, height: 844 });
  const phoneRow = await page.evaluate(() => {
    const row = document.querySelector(".today-skill-actions");
    if (!row) return null;
    const boxes = [...row.querySelectorAll("button")].map((b) => {
      const r = b.getBoundingClientRect();
      return { y: r.y, height: r.height };
    });
    return boxes;
  });
  expect(phoneRow).not.toBeNull();
  expect(phoneRow!.length).toBeGreaterThanOrEqual(2);
  for (const box of phoneRow!) {
    expect(Math.abs(box.y - phoneRow![0].y)).toBeLessThanOrEqual(2);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole("button", { name: /^Roadmap$/i }).filter({ visible: true }).first().click();
  const rationaleCount = await page.evaluate(
    () => (document.body.innerText.match(/experienced professional/g) ?? []).length,
  );
  expect(rationaleCount).toBeLessThanOrEqual(1);
  // Phone: hero expanded with Next tag, upcoming row compact.
  await expect(page.locator(".mypath-phases > li.phase-hero .phase-skill-next-tag")).toHaveText("Next");
  const phonePhase = page.locator(".mypath-phases > li").nth(1);
  const phonePhaseBox = await phonePhase.boundingBox();
  expect(phonePhaseBox!.height).toBeLessThanOrEqual(60);
});

// Sample/SEO/About flattening (31 Dec 2026): no giant wrapping
// card, stats are one strip, exactly two CTAs, About sections
// unboxed. Guards the deferred second density PR.
test("flattening: sample article unboxed, stat strip, about unboxed", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/sample-route");
  const article = page.locator(".sample-plan");
  await expect(article).toBeVisible();
  const articleStyle = await article.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      borderTopWidth: style.borderTopWidth,
      width: el.getBoundingClientRect().width,
    };
  });
  expect(articleStyle.borderTopWidth).toBe("0px");
  expect(articleStyle.width).toBeLessThanOrEqual(760);
  const stats = page.locator(".sample-plan-stats");
  await expect(stats).toBeVisible();
  const statsBox = await stats.boundingBox();
  expect(statsBox!.height).toBeLessThanOrEqual(72);
  await expect(page.locator(".sample-plan .primary-btn.guest-cta")).toHaveCount(2);
  await expect(page.locator(".sample-plan-cta-bottom")).toBeVisible();

  await page.goto("/about");
  await expect(page.locator(".about-page h1")).toBeVisible();
  const borders = await page.evaluate(() =>
    [".about-hero", ".difference-demo", ".guest-step"].map((selector) => {
      const el = document.querySelector(selector);
      return el ? getComputedStyle(el).borderTopWidth : "missing";
    }),
  );
  expect(borders).toEqual(["0px", "0px", "0px"]);

  // No horizontal overflow at phone width on either page.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/sample-route", "/about"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});


// Density Phase 2: knowledge zero-state has one Add note and no
// search; footer targets >=44px; sample totals rounded (~167h).
test("density phase 2: knowledge zero state, footer, rounded totals", async ({ page }) => {
  await page.goto("/sample-route");
  await expect(page.getByText(/~\d+h at 5 hrs\/week/)).toBeVisible();
  const footerHeights = await page.locator(".footer-link").evaluateAll((els) =>
    els.filter((el) => (el as HTMLElement).offsetParent !== null)
      .map((el) => el.getBoundingClientRect().height));
  expect(footerHeights.length).toBeGreaterThan(0);
  for (const h of footerHeights) expect(h).toBeGreaterThanOrEqual(44);
  await page.goto("/knowledge");
  await expect(page.getByRole("button", { name: /Add note/i })).toHaveCount(1);
  await expect(page.getByLabel(/Search notes/i)).toHaveCount(0);
  await page.goto("/settings");
  const card = page.locator(".settings-card").first();
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  expect(box!.height).toBeLessThanOrEqual(320);
});

// Block the service worker for these two tests: once it controls the
// page it fetches hashed assets itself, so page.route() never sees
// the chunk request (chunkRequests stayed 0 in CI). Blocking it
// simulates the real failure — chunk absent from cache, import 404s.
test.describe("chunk-load recovery", () => {
  test.use({ serviceWorkers: "block" });

test("stale lazy chunk after a deploy recovers with one automatic reload", async ({ page }) => {
  // Simulate the 31 Dec Sentry error: the shell asks for a hashed
  // MyPathPage chunk that the latest deploy deleted (first request
  // fails), then the automatic reload fetches the fresh shell and
  // the chunk loads normally.
  let chunkRequests = 0;
  await page.route("**/assets/MyPathPage-*.js", async (route) => {
    chunkRequests += 1;
    if (chunkRequests === 1) await route.abort();
    else await route.continue();
  });
  await page.goto("/mypath");
  // Recovered: onboarding renders instead of the crash screen.
  await expect(page.getByRole("heading", { name: /Build your roadmap|Your route/i }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /Something went wrong/i })).toHaveCount(0);
  // Poll, don't sample once: the heading assertions above can pass
  // while the recovery reload is still in flight (shell re-render),
  // so a one-shot count can read 1 before the refetch lands and
  // flake (PR #162, mobile-chromium: heading visible, no error
  // screen, count 1). The poll still proves the reload happened
  // and the chunk was refetched.
  await expect.poll(() => chunkRequests, { timeout: 15_000 }).toBeGreaterThanOrEqual(2);
});

test("chunk failure inside the reload guard shows manual reload, no loop", async ({ page }) => {
  // Pretend we already auto-reloaded seconds ago and the chunk is
  // still missing: the guard must stop a reload loop and show the
  // friendly manual-reload screen.
  await page.addInitScript(() => {
    sessionStorage.setItem("devlearn:chunk-reload-at", String(Date.now()));
  });
  await page.route("**/assets/MyPathPage-*.js", (route) => route.abort());
  await page.goto("/mypath");
  await expect(page.getByRole("heading", { name: /A new version is ready/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Reload DevLearner/i })).toBeVisible();
  // Still on the same screen after a beat: no reload loop.
  await page.waitForTimeout(1500);
  await expect(page.getByRole("heading", { name: /A new version is ready/i })).toBeVisible();
});
});

test("cancelling Google sign-in from Settings returns to Settings with popup reopened", async ({ page }) => {
  // Simulate the OAuth cancel return: Supabase redirects to the site
  // root with error=access_denied in the fragment, while sessionStorage
  // remembers sign-in started on Settings. The learner must land back
  // on Settings (not Home/Roadmap/Weekly) with the popup open and the
  // Google button enabled.
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "devlearn.authReturn",
      JSON.stringify({ page: "settings", startedAt: Date.now() }),
    );
  });
  // Query marker forces a real document load: a hash-only goto from
  // the beforeEach Home load would not reload or rerun the effect.
  await page.goto("/?auth-return=1#error=access_denied&error_code=access_denied");
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByText(/Sign-in cancelled/i)).toBeVisible();
  // Scope to the dialog: Settings also renders inline sign-in options.
  const google = page.getByRole("dialog").getByRole("button", { name: /Continue with Google/i });
  await expect(google).toBeVisible();
  await expect(google).toBeEnabled();
});

// Week-list accordion (1 Jan 2027): opening a skill collapses the
// previously open one; split Part 1/Part 2 occurrences are independent.
test("roadmap week list is a single-open accordion", async ({ page }) => {
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path/i }).first();
  await expect(save).toBeVisible();
  await save.click();
  const heads = page.locator(".mypath-week .mypath-skill-head");
  await expect(heads.first()).toBeVisible();
  await heads.nth(0).click();
  await expect(heads.nth(0)).toHaveAttribute("aria-expanded", "true");
  // Declutter: one meta line, chips behind Details (collapsed first).
  await expect(page.locator(".resource-meta-summary").first()).toBeVisible();
  await expect(page.locator(".resource-chip")).toHaveCount(0);
  await page.locator(".resource-details-toggle").first().click();
  await expect(page.locator(".resource-chip").first()).toBeVisible();
  // Short skip label, full name in aria-label.
  const skip = page.getByRole("button", { name: /Skip — I know it:/ }).first();
  await expect(skip).toHaveText("Skip — I know it");
  await heads.nth(1).click();
  await expect(heads.nth(1)).toHaveAttribute("aria-expanded", "true");
  await expect(heads.nth(0)).toHaveAttribute("aria-expanded", "false");
  // Exactly one expanded skill row in the whole week list.
  await expect(
    page.locator('.mypath-week .mypath-skill-head[aria-expanded="true"]'),
  ).toHaveCount(1);
});

// Part-wise done (1 Jan 2027): ticking Part 1 must not tick Part 2.
test("ticking Part 1 leaves Part 2 open", async ({ page }) => {
  await completeOnboarding(page);
  const save = page.getByRole("button", { name: /Start this path/i }).first();
  await expect(save).toBeVisible();
  await save.click();
  const part1 = page.getByRole("button", { name: /Mark .* Part 1 of \d+ done/ }).first();
  await expect(part1).toBeVisible();
  const label = await part1.getAttribute("aria-label");
  const title = label!.replace(/^Mark /, "").replace(/ Part 1 of \d+ done$/, "");
  await part1.click();
  // Part 1 now offers move-back; Part 2 still offers mark-done.
  await expect(
    page.getByRole("button", { name: new RegExp(`Move ${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} Part 1 back`) }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: new RegExp(`Mark ${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} Part 2 of \\d+ done`) }),
  ).toBeVisible();
  // Storage holds a part-wise record, not a whole-skill done.
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("devlearn.skillCompletions.v1") ?? "{}"),
  );
  const records = Object.values(stored) as { parts?: Record<string, string> }[];
  expect(records.some((record) => record.parts && record.parts["1"])).toBe(true);
});
