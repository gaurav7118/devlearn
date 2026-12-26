import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyHttp,
  flagResource,
  hasTitleDrift,
  monthsSince,
} from "../scripts/check-resource-freshness.mjs";
import { volatilityOf } from "../scripts/resource-freshness.config.mjs";

const NOW = new Date(2026, 11, 26); // 2026-12-26
const video = (overrides = {}) => ({
  title: "Some Video",
  url: "https://www.youtube.com/watch?v=abc123",
  kind: "video",
  free: true,
  publishedYear: 2025,
  lastChecked: "2026-12",
  ...overrides,
});
const kinds = (flags) => flags.map((flag) => flag.kind);

test("volatility: volatile/medium/evergreen classification", () => {
  assert.equal(volatilityOf("llm-apis"), "volatile");
  assert.equal(volatilityOf("numpy-pandas"), "medium");
  assert.equal(volatilityOf("git-github"), "evergreen");
});

test("age rules: volatile flags >2y, medium >3y, evergreen never", () => {
  assert.deepEqual(kinds(flagResource("llm-apis", video({ publishedYear: 2023 }), NOW)), ["stale"]);
  assert.deepEqual(flagResource("llm-apis", video({ publishedYear: 2024 }), NOW), []);
  assert.deepEqual(kinds(flagResource("numpy-pandas", video({ publishedYear: 2022 }), NOW)), ["stale"]);
  assert.deepEqual(flagResource("numpy-pandas", video({ publishedYear: 2023 }), NOW), []);
  assert.deepEqual(flagResource("git-github", video({ publishedYear: 2016 }), NOW), []);
});

test("missing metadata flagged; ongoing hubs exempt from publishedYear", () => {
  const noYear = video({ publishedYear: undefined });
  assert.ok(kinds(flagResource("llm-apis", noYear, NOW)).includes("missing-metadata"));
  const hub = video({
    url: "https://www.youtube.com/@statquest",
    publishedYear: undefined,
  });
  assert.deepEqual(flagResource("ml-concepts", hub, NOW), []);
  const noChecked = video({ lastChecked: undefined });
  assert.ok(kinds(flagResource("llm-apis", noChecked, NOW)).includes("missing-metadata"));
});

test("due-for-check after 2 months, informational only", () => {
  assert.deepEqual(
    kinds(flagResource("llm-apis", video({ lastChecked: "2026-09" }), NOW)),
    ["due-for-check"]);
  assert.deepEqual(flagResource("llm-apis", video({ lastChecked: "2026-11" }), NOW), []);
  assert.equal(monthsSince("2026-09", NOW), 3);
  assert.equal(monthsSince("garbage", NOW), null);
});

test("non-video resources get no age/metadata flags", () => {
  const docs = { title: "Docs", url: "https://example.com", kind: "docs", free: true };
  assert.deepEqual(flagResource("llm-apis", docs, NOW), []);
});

test("dead vs unverified: only definitive not-found is dead", () => {
  assert.equal(classifyHttp(200), "alive");
  assert.equal(classifyHttp(301), "alive");
  assert.equal(classifyHttp(404), "dead");
  assert.equal(classifyHttp(410), "dead");
  assert.equal(classifyHttp(401, { oembed: true }), "dead");
  assert.equal(classifyHttp(403), "unverified"); // bot-block
  assert.equal(classifyHttp(429), "unverified");
  assert.equal(classifyHttp(503), "unverified");
  assert.equal(classifyHttp(401), "unverified"); // non-oEmbed auth wall
});

test("title drift: retitled video flagged, suffixes ignored", () => {
  assert.equal(hasTitleDrift(
    "Data Analysis with Python — NumPy chapters (freeCodeCamp.org)",
    "Data Analysis with Python - Full Course for Beginners"), false);
  assert.equal(hasTitleDrift(
    "Prompting 101 (Anthropic)",
    "10 Ways To Make Money With AI In 2026"), true);
});
