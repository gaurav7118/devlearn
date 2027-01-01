import { expect, test } from "@playwright/test";

// Responsive matrix (Gaurav, iPhone 15 primary): no horizontal
// overflow on key guest pages at phone/tablet/desktop widths.
// 320 small, 360 Galaxy, 393 iPhone 15, 412 Pixel, 430 large phone,
const WIDTHS = [320, 360, 393, 412, 430, 768, 800, 1024, 1280, 1920];
const PAGES = ["/", "/mypath", "/about", "/sample-route", "/ai-engineer-roadmap-for-freshers", "/privacy"];

for (const width of WIDTHS) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle").catch(() => {});
      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        const offenders = [...document.querySelectorAll<HTMLElement>("body *")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
          })
          .slice(0, 5)
          .map((el) => `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80));
        return { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth, offenders };
      });
      expect(overflow.scrollWidth, `${path} @${width}px offenders: ${overflow.offenders.join(", ")}`)
        .toBeLessThanOrEqual(overflow.innerWidth + 1);
    }
  });
}

test("onboarding options fit iPhone 15 width without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/mypath");
  const buildOwn = page.getByRole("button", { name: /Build my route — 6 questions/i }).first();
  await expect(buildOwn).toBeVisible();
  await buildOwn.click();
  await expect(page.getByText(/Question 1 of/i)).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

// Expanded-phase overflow guard (1 Jan 2027 screenshot): the
// declutter moved the long "Phase check · Quick check — 3 sample
// questions from this phase" toggle inside the expanded phase, but
// its old white-space:nowrap survived, so at iPhone width the line
// could not wrap and pushed the whole Roadmap sideways. The matrix
// above only loads guest pages, so it never saw an expanded phase.
for (const { width, theme } of [
  { width: 320, theme: "dark" },
  { width: 360, theme: "dark" },
  { width: 393, theme: "dark" },
  { width: 393, theme: "light" },
  { width: 412, theme: "dark" },
  { width: 430, theme: "dark" },
  { width: 430, theme: "light" },
] as const) {
  test(`expanded phase fits ${width}px (${theme}) without overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.addInitScript((t) => {
      localStorage.clear();
      localStorage.setItem("devlearn-theme", t);
    }, theme);
    await page.goto("/");
    await page.getByRole("button", { name: /Start — 6 questions/i }).click();
    const buildOwn = page.getByRole("button", { name: /Build my route — 6 questions/i }).first();
    await expect(buildOwn).toBeVisible();
    await buildOwn.click();
    const continueButton = page.getByRole("button", { name: /^Continue$/i });
    await page.getByRole("button", { name: /AI Engineer job/i }).click();
    await continueButton.click();
    await page.getByRole("button", { name: /5\+ years/i }).click();
    await page.getByRole("button", { name: /^Backend$/i }).click();
    await continueButton.click();
    await page.getByRole("button", { name: /^Python$/i }).first().click();
    await continueButton.click();
    const basicButtons = page.getByRole("button", { name: /^Basic$/i });
    await expect(basicButtons.first()).toBeVisible();
    for (let i = 0, n = await basicButtons.count(); i < n; i += 1) {
      await basicButtons.nth(i).click();
    }
    await continueButton.click();
    await page.getByRole("button", { name: /^6 months$/i }).click();
    await page.getByRole("button", { name: /^5 hrs\/week$/i }).click();
    await continueButton.click();
    await page.getByRole("button", { name: /Job-ready core/i }).click();
    await page.getByRole("button", { name: /See my path/i }).click();
    await page.getByRole("button", { name: /Start this path/i }).first().click();

    // Mobile gate (Gaurav, 1 Jan 2027) + Option C: summary strip
    // fits, current phase hero opens by default on phones too with
    // the next skill highlighted, upcoming rows stay compact
    // one-liners, tap targets >=44px, nothing leaves the card.
    const nextStrip = page.locator(".mypath-next-strip");
    await expect(nextStrip).toBeVisible();
    await expect(nextStrip).toContainText(/Week 1 of \d+/);
    await expect(nextStrip).toContainText(/Next:/);
    await expect(page.locator(".mypath-phase-meta").first()).toContainText(/Weeks? \d+/);
    const hero = page.locator(".mypath-phases > li.phase-hero");
    await expect(hero).toBeVisible();
    await expect(hero.locator("button.mypath-phase-main")).toHaveAttribute("aria-expanded", "true");
    await expect(hero.locator(".phase-skill-next-tag")).toHaveText("Next");
    const compactRow = page.locator(".mypath-phases > li").nth(1);
    const compactBox = await compactRow.boundingBox();
    expect(compactBox!.height, `compact phase row @${width}px`).toBeLessThanOrEqual(60);
    const collapsed = await page.evaluate(() => {
      const toggle = document.querySelector(".mypath-phases > li:nth-child(2) button.mypath-phase-main");
      const card = toggle?.closest(".mypath-phases > li");
      const count = card?.querySelector(".mypath-phase-side");
      const chevron = card?.querySelector(".phase-chevron");
      const skillRow = document.querySelector(".phase-hero .phase-skill-row");
      const box = (el: Element | null | undefined) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, height: r.height };
      };
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        expanded: toggle?.getAttribute("aria-expanded"),
        toggle: box(toggle),
        card: box(card),
        count: box(count),
        chevron: box(chevron),
        skillRow: box(skillRow),
      };
    });
    expect(collapsed.scrollWidth, `Roadmap hero+compact @${width}px ${theme}`)
      .toBeLessThanOrEqual(collapsed.innerWidth + 1);
    expect(collapsed.expanded).toBe("false");
    expect(collapsed.toggle!.height).toBeGreaterThanOrEqual(44);
    expect(collapsed.skillRow!.height).toBeGreaterThanOrEqual(44);
    expect(collapsed.count!.right).toBeLessThanOrEqual(collapsed.card!.right + 1);
    expect(collapsed.chevron!.right).toBeLessThanOrEqual(collapsed.card!.right + 1);

    // Collapse hero, expand a non-current phase: same skill-row
    // style + Phase check inside, still no sideways shift.
    const phaseToggle = page.locator(".mypath-phases > li").nth(1).locator("button.mypath-phase-main");
    await expect(phaseToggle).toBeVisible();
    await phaseToggle.click();
    await expect(page.locator(".mypath-phases > li").nth(1).locator(".phase-skill-row").first()).toBeVisible();
    const phaseCheck = page
      .getByRole("button", { name: /Phase check · Quick check — 3 sample questions from this phase/i })
      .first();
    await expect(phaseCheck).toBeVisible();
    await phaseCheck.scrollIntoViewIfNeeded();

    const fit = await page.evaluate(() => {
      const toggle = document.querySelector(".phase-expanded .micro-check-toggle");
      const card = toggle?.closest(".mypath-phases > li");
      const box = (el: Element | null | undefined) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, width: r.width };
      };
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        toggle: box(toggle),
        card: box(card),
      };
    });
    expect(fit.scrollWidth, `Roadmap expanded phase @${width}px ${theme}`)
      .toBeLessThanOrEqual(fit.innerWidth + 1);
    expect(fit.toggle).not.toBeNull();
    expect(fit.toggle!.left).toBeGreaterThanOrEqual(-1);
    expect(fit.toggle!.right).toBeLessThanOrEqual(fit.innerWidth + 1);
    expect(fit.toggle!.right).toBeLessThanOrEqual(fit.card!.right + 1);

    // Home with a saved route must not overflow either.
    await page.goto("/");
    await page.waitForLoadState("networkidle").catch(() => {});
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(homeOverflow, `Home @${width}px ${theme}`).toBeLessThanOrEqual(1);
  });
}
