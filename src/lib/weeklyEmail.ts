/**
 * Weekly email nudge: pure preference-state, composition and gating
 * logic shared by the Settings UI and (copied, keep in sync) the
 * Supabase Edge Function in supabase/functions/weekly-email/.
 *
 * Honesty rules baked in here:
 *  - Sending is opt-in only, signed-in account email only.
 *  - A pre-launch local preference never auto-enrols anyone: it maps
 *    to "needs-confirm" until the user explicitly confirms, exactly
 *    as the privacy policy promised.
 *  - Copy is forgiving: no streaks, no guilt, no overdue framing.
 */

export type ServerEmailPreference = {
  weeklyNudge: boolean;
  confirmedAt: string | null;
};

export type EmailPreferenceState =
  | "signed-out"
  | "needs-confirm"
  | "enabled"
  | "disabled";

/**
 * Resolve what Settings should show. `server` is null when the user
 * has no email_preferences row yet; `localOptIn` is the pre-launch
 * device preference. A local opt-in with no server row (or a server
 * row that was never confirmed) must confirm before any email.
 */
export const resolveEmailPreferenceState = (input: {
  signedIn: boolean;
  server: ServerEmailPreference | null;
  localOptIn: boolean;
}): EmailPreferenceState => {
  if (!input.signedIn) return "signed-out";
  if (input.server?.weeklyNudge && input.server.confirmedAt) return "enabled";
  if (input.localOptIn && !input.server?.confirmedAt) return "needs-confirm";
  return "disabled";
};

/** Row written when the user confirms/enables or disables the nudge. */
export const emailPreferenceRow = (
  userId: string,
  enabled: boolean,
  nowIso: string,
): {
  user_id: string;
  weekly_nudge: boolean;
  confirmed_at: string | null;
  updated_at: string;
} => ({
  user_id: userId,
  weekly_nudge: enabled,
  confirmed_at: enabled ? nowIso : null,
  updated_at: nowIso,
});

/**
 * ISO week key (e.g. "2027-W01") for the Asia/Kolkata calendar date,
 * used as the send-log idempotency key: one nudge per user per week,
 * however many times the cron fires or is retried.
 */
export const isoWeekKeyIst = (now: Date): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  // Work in UTC on the IST calendar date to avoid timezone drift.
  const date = new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
  // ISO week: shift to the Thursday of this week.
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const isoYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
};

/** Kill switch + test allowlist gating for a send run. */
export const weeklyEmailGate = (env: {
  enabled?: string;
  testOnly?: string;
}): { allowed: boolean; reason: string; testOnly: string[] } => {
  const testOnly = (env.testOnly ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  if (env.enabled !== "true") {
    return { allowed: false, reason: "kill switch off", testOnly };
  }
  return { allowed: true, reason: testOnly.length ? "test allowlist" : "live", testOnly };
};

export const isEmailAllowed = (email: string, testOnly: string[]): boolean =>
  testOnly.length === 0 || testOnly.includes(email.trim().toLowerCase());

/** Constant-time string comparison for secrets/tokens. */
export const timingSafeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const WEEKLY_EMAIL_LINK =
  "https://devlearner.co.in/mypath?utm_source=email&utm_medium=weekly_nudge";

/**
 * Where the Edge Function sends a browser after an unsubscribe click.
 * Supabase serves Edge Function HTML on the supabase.co domain as
 * text/plain (anti-phishing), so the function must redirect to a real
 * page on devlearner.co.in instead of returning markup. Mirrored in
 * supabase/functions/weekly-email/index.ts — keep in sync.
 */
export const unsubscribeResultUrl = (ok: boolean): string =>
  ok
    ? "https://devlearner.co.in/unsubscribed"
    : "https://devlearner.co.in/unsubscribed?status=failed";

/** True when the /unsubscribed page should show the failure variant. */
export const unsubscribeFailedFromSearch = (search: string): boolean =>
  new URLSearchParams(search).get("status") === "failed";

export type WeeklyEmailContent = { subject: string; text: string; html: string };

/**
 * Compose the weekly nudge. `focusTitle` is the next unfinished skill
 * when derivable from synced state; null (no synced path yet) gets
 * honest restart copy instead of invented progress.
 */
export const composeWeeklyEmail = (input: {
  focusTitle: string | null;
  weeklyHours: number | null;
  unsubscribeUrl: string;
}): WeeklyEmailContent => {
  const hoursLine =
    input.weeklyHours && input.weeklyHours > 0
      ? `Your plan is paced at about ${input.weeklyHours} hour${input.weeklyHours === 1 ? "" : "s"} a week — small, steady sessions beat weekend marathons.`
      : "Small, steady sessions beat weekend marathons — even 30 focused minutes counts.";
  const focusLine = input.focusTitle
    ? `This week's focus on your route: ${input.focusTitle}.`
    : "Your route is waiting whenever you are — pick it up with one small session.";
  const subject = input.focusTitle
    ? `Your week on DevLearner: ${input.focusTitle}`
    : "Your week on DevLearner";
  const text = [
    "Hi,",
    "",
    focusLine,
    hoursLine,
    "",
    "Missed last week? No problem and no catching-up debt — your route re-plans around your life. Today only needs today's session.",
    "",
    `Continue your route: ${WEEKLY_EMAIL_LINK}`,
    "",
    "— DevLearner",
    "Your route, not everyone's roadmap.",
    "",
    `You are receiving this because you opted in to the weekly nudge in DevLearner Settings. Unsubscribe: ${input.unsubscribeUrl}`,
  ].join("\n");
  const html = [
    `<p>Hi,</p>`,
    `<p>${escapeHtml(focusLine)}</p>`,
    `<p>${escapeHtml(hoursLine)}</p>`,
    `<p>Missed last week? No problem and no catching-up debt — your route re-plans around your life. Today only needs today's session.</p>`,
    `<p><a href="${WEEKLY_EMAIL_LINK}">Continue your route</a></p>`,
    `<p>— DevLearner<br>Your route, not everyone's roadmap.</p>`,
    `<p style="color:#666;font-size:12px">You are receiving this because you opted in to the weekly nudge in DevLearner Settings. <a href="${escapeHtml(input.unsubscribeUrl)}">Unsubscribe</a></p>`,
  ].join("\n");
  return { subject, text, html };
};

/**
 * Next unfinished skill id from synced core state, or null. Mirrors
 * pathProgress: first path skill not marked done/known and not in the
 * path's completed list. Defensive about malformed synced JSON.
 */
export const nextSkillIdFromCoreState = (core: {
  path: unknown;
  skillCompletions: unknown;
}): string | null => {
  const path = core.path as
    | { skillIds?: unknown; completedSkillIds?: unknown }
    | null
    | undefined;
  if (!path || !Array.isArray(path.skillIds)) return null;
  const completed = new Set(
    Array.isArray(path.completedSkillIds)
      ? path.completedSkillIds.filter((id): id is string => typeof id === "string")
      : [],
  );
  const completions =
    core.skillCompletions && typeof core.skillCompletions === "object"
      ? (core.skillCompletions as Record<string, unknown>)
      : {};
  for (const id of path.skillIds) {
    if (typeof id !== "string" || completed.has(id)) continue;
    // A whole-skill record means done or known (absent state =
    // legacy "done"); a part-wise record (parts present) means the
    // skill is still in progress. See skillStateOf.
    const record = completions[id] as { parts?: unknown } | undefined;
    if (record && !(record.parts && typeof record.parts === "object" && Object.keys(record.parts).length > 0)) continue;
    return id;
  }
  return null;
};

/** Planned weekly hours from synced profile/path, or null. */
export const weeklyHoursFromCoreState = (core: {
  profile: unknown;
  path: unknown;
}): number | null => {
  const profile = core.profile as { weeklyHours?: unknown } | null | undefined;
  const path = core.path as { weeklyHours?: unknown } | null | undefined;
  for (const value of [profile?.weeklyHours, path?.weeklyHours]) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 40) {
      return value;
    }
  }
  return null;
};
