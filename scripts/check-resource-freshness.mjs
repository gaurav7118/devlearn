#!/usr/bin/env node
/**
 * Monthly resource freshness checker (detection only — nothing auto-ships).
 *
 * Walks every resource in the skill graph and flags:
 * - dead links (404/410, or YouTube oEmbed 401/404 = deleted/private)
 * - stale videos by topic volatility (see resource-freshness.config.mjs)
 * - missing publishedYear / lastChecked metadata
 * - YouTube title drift (video retitled since curation)
 * - lastChecked older than 2 months (informational: due for re-check)
 *
 * Network failures (timeouts, 5xx, bot-blocks) are "unverified", never
 * "dead" — only a definitive not-found counts as dead.
 *
 * Usage:
 *   node scripts/check-resource-freshness.mjs [--offline] [--out report.md]
 * Exit code: 1 when dead links or stale/missing-metadata flags exist, else 0.
 * Replacements are proposed offline and approved by a human; this script
 * never edits the graph, and lastChecked only changes on real verification.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MAX_VIDEO_AGE_YEARS, volatilityOf } from "./resource-freshness.config.mjs";

const USER_AGENT = "DevLearnFreshnessChecker/1.0 (+https://devlearn.live)";
const TIMEOUT_MS = 10_000;
const CONCURRENCY = 5;

// ---------- pure flagging logic (unit-tested, no network) ----------

export const isOngoingHub = (url) => /youtube\.com\/@/.test(url);

export const isYouTubeVideo = (url) =>
  /youtube\.com\/watch\?/.test(url) || /youtu\.be\//.test(url);

/** Months between a "YYYY-MM" stamp and `now` (Date). null if malformed. */
export const monthsSince = (stamp, now) => {
  const match = /^(\d{4})-(\d{2})$/.exec(stamp ?? "");
  if (!match) return null;
  return (now.getFullYear() - Number(match[1])) * 12
    + (now.getMonth() + 1 - Number(match[2]));
};

/**
 * Age/metadata flags for one resource. Returns array of
 * { kind: "stale" | "missing-metadata" | "due-for-check", detail }.
 */
export const flagResource = (skillId, resource, now = new Date()) => {
  const flags = [];
  if (resource.kind === "video") {
    if (!isOngoingHub(resource.url) && !Number.isInteger(resource.publishedYear)) {
      flags.push({ kind: "missing-metadata", detail: "video has no publishedYear" });
    }
    if (!/^\d{4}-\d{2}$/.test(resource.lastChecked ?? "")) {
      flags.push({ kind: "missing-metadata", detail: "video has no lastChecked (YYYY-MM)" });
    }
    const volatility = volatilityOf(skillId);
    const maxAge = MAX_VIDEO_AGE_YEARS[volatility];
    if (maxAge !== null && Number.isInteger(resource.publishedYear)
        && resource.publishedYear < now.getFullYear() - maxAge) {
      flags.push({
        kind: "stale",
        detail: `${volatility} topic, video from ${resource.publishedYear} `
          + `(older than ${now.getFullYear() - maxAge})`,
      });
    }
  }
  const age = monthsSince(resource.lastChecked, now);
  if (age !== null && age > 2) {
    flags.push({ kind: "due-for-check", detail: `lastChecked ${resource.lastChecked} (${age} months ago)` });
  }
  return flags;
};

/**
 * Classify an HTTP outcome: "alive" | "dead" | "unverified".
 * Only definitive not-found is dead; bot-blocks (403), rate limits,
 * 5xx and network errors are unverified.
 */
export const classifyHttp = (status, { oembed = false } = {}) => {
  if (status >= 200 && status < 400) return "alive";
  if (status === 404 || status === 410) return "dead";
  if (oembed && status === 401) return "dead"; // private/embedding-disabled video
  return "unverified";
};

const normaliseTitle = (title) => title
  .toLowerCase()
  .replace(/\([^)]*\)/g, " ") // channel/year parentheticals we append
  .replace(/[—–-].*$/, " ") // chapter/assignment suffixes after a dash
  .replace(/[^a-z0-9 ]/g, " ")
  .split(/\s+/)
  .filter((word) => word.length > 2);

/** True when the live YouTube title no longer resembles the stored title. */
export const hasTitleDrift = (storedTitle, liveTitle) => {
  const stored = new Set(normaliseTitle(storedTitle));
  const live = new Set(normaliseTitle(liveTitle));
  if (stored.size === 0 || live.size === 0) return false;
  const overlap = [...stored].filter((word) => live.has(word)).length;
  return overlap / Math.min(stored.size, live.size) < 0.5;
};

// ---------- network checks (polite: timeout, UA, limited concurrency) ----------

const fetchWithTimeout = async (url, options = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      ...options,
      headers: { "user-agent": USER_AGENT, ...(options.headers ?? {}) },
    });
  } finally {
    clearTimeout(timer);
  }
};

/** Check one URL. Returns { status, detail, liveTitle? }. */
export const checkUrl = async (url) => {
  try {
    if (isYouTubeVideo(url)) {
      const oembed = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
      const response = await fetchWithTimeout(oembed);
      const status = classifyHttp(response.status, { oembed: true });
      if (status !== "alive") return { status, detail: `oEmbed HTTP ${response.status}` };
      const data = await response.json().catch(() => ({}));
      return { status, detail: "oEmbed OK", liveTitle: data.title ?? null };
    }
    let response = await fetchWithTimeout(url, { method: "HEAD" });
    if (response.status === 405 || response.status === 501
        || classifyHttp(response.status) === "dead") {
      // Some servers mishandle HEAD; confirm a "dead" verdict with GET.
      response = await fetchWithTimeout(url, { method: "GET" });
    }
    return {
      status: classifyHttp(response.status),
      detail: `HTTP ${response.status}`,
    };
  } catch (error) {
    return { status: "unverified", detail: `network error: ${error.name}` };
  }
};

const mapWithConcurrency = async (items, limit, fn) => {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  }));
  return results;
};

// ---------- report ----------

export const buildReport = ({ checkedAt, totalResources, totalSkills, groups }) => {
  const lines = [
    "# DevLearn resource freshness report",
    "",
    `Checked ${checkedAt} · ${totalResources} resources across ${totalSkills} skills.`,
    "Detection only: replacements are proposed offline and approved by a human before shipping.",
    "",
  ];
  const section = (title, items, emptyText) => {
    lines.push(`## ${title} (${items.length})`, "");
    if (items.length === 0) lines.push(emptyText, "");
    else {
      for (const item of items) lines.push(`- ${item}`);
      lines.push("");
    }
  };
  section("Dead links — replace now", groups.dead, "None. 🎉");
  section("Stale or missing metadata — replace/retag", groups.stale, "None. 🎉");
  section("Title drift — verify still the same content", groups.drift, "None.");
  section("Unverified — network/bot-block, re-check manually", groups.unverified, "None.");
  section("Due for re-check (lastChecked > 2 months, informational)", groups.due, "None.");
  return lines.join("\n");
};

// ---------- graph loading ----------

const loadSkills = () => {
  // Reuse the test compile pipeline: tsc the TS data to CommonJS, then require.
  const compile = spawnSync("node", ["scripts/compile-test-sources.mjs"], { stdio: "inherit" });
  if (compile.status !== 0) throw new Error("compile-test-sources failed");
  const require = createRequire(import.meta.url);
  const { SKILLS } = require("../node_modules/.cache/devlearn-tests/data/skillGraph.js");
  return SKILLS;
};

// ---------- main ----------

const main = async () => {
  const args = process.argv.slice(2);
  const offline = args.includes("--offline");
  const outIndex = args.indexOf("--out");
  const outFile = outIndex >= 0 ? args[outIndex + 1] : null;
  const now = new Date();

  const skills = loadSkills();
  const entries = skills.flatMap((skill) =>
    skill.resources.map((resource) => ({ skill, resource })));

  const groups = { dead: [], stale: [], drift: [], unverified: [], due: [] };
  const label = ({ skill, resource }) =>
    `\`${skill.id}\` — [${resource.title}](${resource.url})`;

  for (const entry of entries) {
    for (const flag of flagResource(entry.skill.id, entry.resource, now)) {
      const line = `${label(entry)}: ${flag.detail}`;
      if (flag.kind === "due-for-check") groups.due.push(line);
      else groups.stale.push(line);
    }
  }

  if (!offline) {
    const uniqueUrls = [...new Set(entries.map(({ resource }) => resource.url))];
    const checks = await mapWithConcurrency(uniqueUrls, CONCURRENCY, checkUrl);
    const byUrl = new Map(uniqueUrls.map((url, i) => [url, checks[i]]));
    for (const entry of entries) {
      const check = byUrl.get(entry.resource.url);
      if (check.status === "dead") {
        groups.dead.push(`${label(entry)}: ${check.detail}`);
      } else if (check.status === "unverified") {
        groups.unverified.push(`${label(entry)}: ${check.detail}`);
      } else if (check.liveTitle && hasTitleDrift(entry.resource.title, check.liveTitle)) {
        groups.drift.push(
          `${label(entry)}: live title is "${check.liveTitle}"`);
      }
    }
  }

  const report = buildReport({
    checkedAt: now.toISOString().slice(0, 10) + (offline ? " (offline: age/metadata only)" : ""),
    totalResources: entries.length,
    totalSkills: skills.length,
    groups,
  });
  console.log(report);
  if (outFile) writeFileSync(outFile, report + "\n");

  const actionable = groups.dead.length + groups.stale.length;
  console.error(
    `freshness: ${groups.dead.length} dead, ${groups.stale.length} stale/missing, `
    + `${groups.drift.length} drift, ${groups.unverified.length} unverified, `
    + `${groups.due.length} due-for-check`);
  process.exit(actionable > 0 ? 1 : 0);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(2);
  });
}
