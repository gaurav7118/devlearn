import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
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
  assert.match(index, /og:title" content="DevLearner · Your pace\. Your path\. Real progress\."/);
  const manifest = JSON.parse(readFileSync(join(root, "public/manifest.webmanifest"), "utf8"));
  assert.equal(manifest.short_name, "DevLearner");
  const nav = readFileSync(join(root, "src/components/WorkspaceNavigation.tsx"), "utf8");
  assert.match(nav, /<strong>DevLearner<\/strong>/);
});

test("footer shows a dynamic-year copyright line with the tagline", () => {
  const workspace = readFileSync(join(root, "src/components/DevLearnWorkspace.tsx"), "utf8");
  assert.match(workspace, /© \{new Date\(\)\.getFullYear\(\)\} DevLearner/);
  assert.match(workspace, /YOUR PACE\. YOUR PATH\. REAL PROGRESS\./);
});

test("manifest keeps maskable icons separate from standard icons", () => {
  // Android launcher masks crop maskable icons to the device shape, so those
  // files need a full-bleed background with the logo inside the safe zone.
  // The standard icons keep their dark border for iPhone and general use.
  // One entry must never claim both purposes, or Android crops the bordered
  // artwork and clips the sides of the purple tile.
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
