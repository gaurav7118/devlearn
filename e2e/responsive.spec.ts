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
