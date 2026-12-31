import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// Phone polish (1 Jan 2027): guest + signed-in screenshot review.
test("card descriptions clear the floated icon (no first-line indent)", () => {
  assert.match(read("src/styles.css"), /\.settings-card>p,\.review-side>p\{clear:left\}/);
});
test("bottom nav: More active on secondary pages + About, opaque both themes", () => {
  const nav = read("src/components/WorkspaceNavigation.tsx");
  assert.match(nav, /mobileMoreOpen \|\| secondaryNavigation\.some\(\(item\) => item\.id === page\) \|\| page === "about"/);
  assert.match(read("src/styles.css"),
    /\.mobile-bottom-nav,\.app-shell\[data-theme="light"\] \.mobile-bottom-nav\{\s*background:var\(--dl-surface\);backdrop-filter:none\}/);
});
test("honest-check hours rounded like stats, delete disabled muted, select 44px, footer links consistent", () => {
  assert.match(read("src/pages/MyPathPage.tsx"), /Honest check:<\/b> \{approxHours\(path\.totalHours\)\} at/);
  const css = read("src/styles.css");
  assert.match(css, /\.app-shell\[data-theme="light"\] \.secondary-btn\.danger-btn:disabled\{[^}]*color:var\(--dl-muted\)/);
  assert.match(css, /\.modal select\{min-height:44px;height:44px\}/);
  assert.match(css, /\.footer-link\{text-decoration:none\}/);
});
