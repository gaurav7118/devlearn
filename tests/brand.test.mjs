import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;

// Internal identifiers that intentionally keep the old name: renaming them
// would orphan saved user data or break deployed paths.
const ALLOWLIST = [
  "DevLearnWorkspace", // internal component name
  "devlearn.", // localStorage keys (devlearn.profile.v1, ...)
  "devlearn-", // theme key, backup filename prefix is devlearner- now; cache names
  "/devlearn/", // GitHub Pages base path / service worker scope
  "devlearn.live", // current production domain until DNS switch
  "gaurav7118/devlearn", // GitHub repo
];

function collect(dir, exts) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...collect(path, exts));
    else if (exts.some((ext) => entry.endsWith(ext))) out.push(path);
  }
  return out;
}

test("no user-visible DevLearn brand strings remain (internal keys allowlisted)", () => {
  const files = [
    ...collect(join(root, "src"), [".tsx", ".ts"]),
    join(root, "index.html"),
    join(root, "public/manifest.webmanifest"),
    join(root, "README.md"),
    join(root, "package.json"),
  ];
  const offenders = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    text.split("\n").forEach((line, index) => {
      if (!/DevLearn|DEVLEARN(?!ER)/.test(line)) return;
      if (line.includes("DevLearner") && !/DevLearn(?!er)/.test(line.replaceAll("DevLearner", ""))) return;
      if (ALLOWLIST.some((allowed) => line.includes(allowed))) return;
      offenders.push(`${file.replace(root, "")}:${index + 1}: ${line.trim().slice(0, 120)}`);
    });
  }
  assert.deepEqual(offenders, []);
});

test("brand surfaces say DevLearner with the tagline", () => {
  const index = readFileSync(join(root, "index.html"), "utf8");
  assert.match(index, /<title>DevLearner/);
  assert.match(index, /og:title" content="DevLearner"/);
  const manifest = JSON.parse(readFileSync(join(root, "public/manifest.webmanifest"), "utf8"));
  assert.equal(manifest.short_name, "DevLearner");
  const nav = readFileSync(join(root, "src/components/WorkspaceNavigation.tsx"), "utf8");
  assert.match(nav, /<strong>DevLearner<\/strong>/);
});

test("footer shows a dynamic-year copyright line with the tagline", () => {
  const workspace = readFileSync(join(root, "src/components/DevLearnWorkspace.tsx"), "utf8");
  assert.match(workspace, /© \{new Date\(\)\.getFullYear\(\)\} DevLearner/);
  assert.match(workspace, /YOUR ROUTE, NOT EVERYONE'S ROADMAP/);
});

test("manifest keeps maskable icons separate from standard icons", () => {
  // Android launcher masks crop maskable icons to the device shape, so those
  // files need a full-bleed background with the logo inside the safe zone.
  // One entry must never claim both purposes, or Android could crop the
  // standard artwork (sized for the iPhone squircle) at the sides.
  const manifest = JSON.parse(readFileSync(join(root, "public/manifest.webmanifest"), "utf8"));
  const purposesOf = (icon) => new Set((icon.purpose ?? "any").split(/\s+/).filter(Boolean));

  for (const icon of manifest.icons) {
    const purposes = purposesOf(icon);
    assert.ok(
      !(purposes.has("any") && purposes.has("maskable")),
      `${icon.src} must not combine "any" and "maskable" purposes`,
    );
  }

  const maskablePngSizes = manifest.icons
    .filter((icon) => icon.type === "image/png" && purposesOf(icon).has("maskable"))
    .map((icon) => icon.sizes)
    .sort();
  assert.deepEqual(maskablePngSizes, ["192x192", "512x512"]);

  const standardPngSizes = manifest.icons
    .filter((icon) => icon.type === "image/png" && purposesOf(icon).has("any"))
    .map((icon) => icon.sizes)
    .sort();
  assert.deepEqual(standardPngSizes, ["192x192", "512x512"]);
});

test("legal pages exist, are linked, and placeholders are explicit", () => {
  const legal = readFileSync(join(root, "src/pages/LegalPage.tsx"), "utf8") +
    readFileSync(join(root, "src/data/legalContent.ts"), "utf8");
  assert.match(legal, /Privacy Policy/);
  assert.match(legal, /Terms of Service/);
  assert.match(legal, /support@devlearner\.co\.in/);
  assert.match(legal, /uses Plausible Analytics/);
  const dashboard = readFileSync(join(root, "src/components/DashboardPage.tsx"), "utf8");
  assert.match(dashboard, /setPage\("privacy"\)/);
  assert.match(dashboard, /setPage\("terms"\)/);
  const settings = readFileSync(join(root, "src/pages/SettingsPage.tsx"), "utf8");
  assert.match(settings, /setPage\("privacy"\)/);
  assert.match(settings, /setPage\("terms"\)/);
});

test("no user-visible GitHub repository link; legal links remain", () => {
  const nav = readFileSync(join(root, "src/components/WorkspaceNavigation.tsx"), "utf8");
  assert.doesNotMatch(nav, /github\.com\/gaurav7118/);
  assert.doesNotMatch(nav, /GitHub repository/);
  const dashboard = readFileSync(join(root, "src/components/DashboardPage.tsx"), "utf8");
  assert.match(dashboard, /setPage\("privacy"\)/);
  assert.match(dashboard, /setPage\("terms"\)/);
});

// App icon (30 Dec 2026 iPhone screenshot): the old inset purple tile
// read as a thick black inner frame and was off-brand. Icons are now
// full-bleed #0b1020 with a white D + blue bar, cache-busted as -v2
// filenames so iOS/Android fetch the new artwork on re-add.
test("app icons are full-bleed dark with blue mark, cache-busted", () => {
  const index = readFileSync(join(root, "index.html"), "utf8");
  assert.match(index, /rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon-v2\.png"/);
  assert.match(index, /rel="icon" type="image\/svg\+xml" href="\/devlearn-icon-v2\.svg"/);
  assert.match(index, /og:image" content="https:\/\/devlearner\.co\.in\/og-image-v2\.png"/);

  const manifest = JSON.parse(readFileSync(join(root, "public/manifest.webmanifest"), "utf8"));
  for (const icon of manifest.icons) assert.match(icon.src, /-v2\.(png|svg)$/);
  assert.equal(manifest.background_color, "#0b1020");
  assert.equal(manifest.theme_color, "#0b1020");

  for (const file of ["public/devlearn-icon-v2.svg", "public/icon-maskable-v2.svg"]) {
    const svg = readFileSync(join(root, file), "utf8");
    // Edge-to-edge dark background, no rounded inner tile, no purple.
    assert.match(svg, /<rect width="512" height="512" fill="#0b1020"\/>/);
    assert.ok(!svg.includes("rx="), `${file} must not draw a rounded frame`);
    assert.ok(!/#9b82ff|#5942bd/i.test(svg), `${file} must not keep the purple gradient`);
    assert.match(svg, /fill="#62a8ff"/);
  }

  // PNGs are generated into dist/ at build time from the same
  // geometry (no binary blobs in the repo to drift from the SVG).
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  assert.match(pkg.scripts.build, /node scripts\/generate-icons\.mjs/);
  const generator = readFileSync(join(root, "scripts/generate-icons.mjs"), "utf8");
  for (const name of [
    "apple-touch-icon-v2.png", "icon-180-v2.png", "icon-192-v2.png", "icon-512-v2.png",
    "icon-maskable-192-v2.png", "icon-maskable-512-v2.png", "og-image-v2.png",
  ]) {
    assert.ok(generator.includes(name), `generator must emit ${name}`);
  }

  const sw = readFileSync(join(root, "public/sw.js"), "utf8");
  assert.match(sw, /devlearn-icon-v2\.svg/);
  assert.match(sw, /devlearn-shell-v4/);
});

// Production verification (30 Dec 2026): /apple-touch-icon-v2.png
// returned Page not found while the other v2 icons loaded — the
// generator never emitted that exact filename. Every icon asset
// referenced by index.html / the manifest must be emitted by the
// generator or shipped from public/, and when a build exists
// (dist/), each referenced asset must exist in dist/.
test("every referenced icon asset is generated and present in dist", () => {
  const index = readFileSync(join(root, "index.html"), "utf8");
  const manifest = JSON.parse(readFileSync(join(root, "public/manifest.webmanifest"), "utf8"));
  const generator = readFileSync(join(root, "scripts/generate-icons.mjs"), "utf8");
  const referenced = new Set();
  for (const match of index.matchAll(/(?:href|content)="(?:https:\/\/devlearner\.co\.in)?\/([\w.-]+\.(?:png|svg))"/g)) {
    referenced.add(match[1]);
  }
  for (const icon of manifest.icons) referenced.add(icon.src.replace("./", ""));
  assert.ok(referenced.has("apple-touch-icon-v2.png"), "index must reference the apple touch icon");
  for (const name of referenced) {
    assert.ok(
      generator.includes(`"${name}"`) || existsSync(join(root, "public", name)),
      `${name} is referenced but neither generated nor in public/`,
    );
    if (existsSync(join(root, "dist", "index.html"))) {
      const distFile = join(root, "dist", name);
      assert.ok(existsSync(distFile), `${name} missing from dist/ after build`);
      assert.ok(statSync(distFile).size > 500, `${name} in dist/ looks empty`);
    }
  }
});
