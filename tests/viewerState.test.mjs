import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { resolveViewer, profileSubtitle } = require("../node_modules/.cache/devlearn-tests/lib/viewerState.js");

const profile = {
  version: 1, experienceBand: "5+", currentRole: "backend", stack: ["java"],
  ratings: {}, goal: "ai-engineer-job", timelineMonths: 6, weeklyHours: 8,
  learningStyle: "mixed", freeOnly: true, depthPreference: "core",
};

test("fresh guest sees landing identity, no stats or backup", () => {
  const viewer = resolveViewer({ signedIn: false, profile: null, hasSavedPath: false });
  assert.equal(viewer.mode, "guest");
  assert.equal(viewer.displayName, "Guest");
  assert.equal(viewer.showStats, false);
  assert.equal(viewer.showBackup, false);
  assert.equal(viewer.showLocalNotice, false);
});

test("local-data guest keeps dashboard with device notice, identity from answers", () => {
  const viewer = resolveViewer({ signedIn: false, profile, hasSavedPath: true });
  assert.equal(viewer.mode, "local");
  assert.equal(viewer.showStats, true);
  assert.equal(viewer.showLocalNotice, true);
  assert.match(viewer.subtitle, /Backend developer/);
  assert.match(viewer.subtitle, /5\+ years/);
});

test("saved profile without a path is still a guest (no half-personal home)", () => {
  const viewer = resolveViewer({ signedIn: false, profile, hasSavedPath: false });
  assert.equal(viewer.mode, "guest");
});

test("signed-in identity comes from the account, never hardcoded", () => {
  const named = resolveViewer({ signedIn: true, accountName: "Asha Rao", accountEmail: "asha@example.com", profile, hasSavedPath: true });
  assert.equal(named.mode, "member");
  assert.equal(named.displayName, "Asha Rao");
  assert.equal(named.initial, "A");
  const emailOnly = resolveViewer({ signedIn: true, accountEmail: "asha@example.com", profile: null, hasSavedPath: false });
  assert.equal(emailOnly.displayName, "asha");
  assert.equal(emailOnly.subtitle, "Your learning workspace");
});

test("profile subtitle adapts to role and band", () => {
  assert.equal(profileSubtitle({ ...profile, currentRole: "student", experienceBand: "student" }), "Student");
  assert.match(profileSubtitle({ ...profile, currentRole: "frontend", experienceBand: "0-2" }), /Frontend developer · 0–2 years/);
});

test("no hardcoded personal identity in UI source", () => {
  const roots = ["src/components", "src/pages"];
  const offenders = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx|ts)$/.test(entry)) {
        const text = readFileSync(path, "utf8");
        // Resource titles naming third-party educators live in src/data, not UI.
        if (/<b>Gaurav<\/b>|Senior Software Engineer|7 years|Product-based companies/.test(text)) offenders.push(path);
      }
    }
  };
  roots.forEach(walk);
  assert.deepEqual(offenders, []);
});
