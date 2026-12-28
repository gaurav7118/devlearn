/**
 * Return loop helpers: next-session derivation, calendar (.ics)
 * generation, and the weekly-email-nudge preference.
 *
 * Email honesty: this local preference is only the pre-launch record
 * and a device mirror. The server preference (email_preferences) is
 * the source of truth for sending — see src/lib/weeklyEmail.ts and
 * supabase/functions/weekly-email/. A local opt-in alone never
 * enrols anyone; Settings asks for explicit confirmation first.
 */

export const REMINDER_PREFERENCE_KEY = "devlearn.reminderPreference.v1";
/** Weeks of sessions written into the downloaded calendar file. */
export const CALENDAR_WEEKS = 8;
/** Fallback study days (Mon/Wed/Fri) when the learner picked none. */
export const DEFAULT_STUDY_DAYS = [1, 3, 5];

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const effectiveStudyDays = (studyDays?: number[]): number[] => {
  const valid = [...new Set((studyDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  return valid.length > 0 ? valid : [...DEFAULT_STUDY_DAYS];
};

/** Session length in minutes: weekly budget over study days, 30–120, rounded to 5. */
export const calendarSessionMinutes = (weeklyHours: number, studyDays?: number[]): number => {
  const days = effectiveStudyDays(studyDays).length;
  const rounded = Math.round(((Math.max(1, weeklyHours) * 60) / days) / 5) * 5;
  return Math.min(120, Math.max(30, rounded));
};

const parseDay = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const toIsoDay = (date: Date): string => date.toISOString().slice(0, 10);
const addDays = (iso: string, days: number): string => {
  const date = parseDay(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDay(date);
};

export type NextSession = {
  /** ISO date (YYYY-MM-DD) of the next study day, today included. */
  date: string;
  dayName: string;
  isToday: boolean;
  minutes: number;
  usingDefaultDays: boolean;
};

export const nextSession = (
  todayIso: string,
  weeklyHours: number,
  studyDays?: number[],
): NextSession => {
  const days = effectiveStudyDays(studyDays);
  const usingDefaultDays = !(studyDays && studyDays.length > 0);
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(todayIso, offset);
    const weekday = parseDay(date).getUTCDay();
    if (days.includes(weekday)) {
      return {
        date,
        dayName: DAY_NAMES[weekday],
        isToday: offset === 0,
        minutes: calendarSessionMinutes(weeklyHours, studyDays),
        usingDefaultDays,
      };
    }
  }
  // Unreachable: effectiveStudyDays is never empty.
  return {
    date: todayIso,
    dayName: DAY_NAMES[parseDay(todayIso).getUTCDay()],
    isToday: true,
    minutes: calendarSessionMinutes(weeklyHours, studyDays),
    usingDefaultDays,
  };
};

const escapeIcsText = (text: string): string =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

const compactDate = (iso: string): string => iso.replace(/-/g, "");

/**
 * Build an .ics calendar with one session per study day for the next
 * CALENDAR_WEEKS weeks, starting from the next study day. Times are
 * floating local time (19:00) so the learner's calendar shows them in
 * their own timezone; duration is the weekly budget split over days.
 */
export const buildCalendarIcs = (input: {
  todayIso: string;
  weeklyHours: number;
  studyDays?: number[];
  focusTitle?: string;
  weeks?: number;
  nowUtc?: string;
}): string => {
  const weeks = input.weeks ?? CALENDAR_WEEKS;
  const days = effectiveStudyDays(input.studyDays);
  const minutes = calendarSessionMinutes(input.weeklyHours, input.studyDays);
  const startHour = 19;
  const endTotalMinutes = startHour * 60 + minutes;
  const endTime = `${String(Math.floor(endTotalMinutes / 60)).padStart(2, "0")}${String(endTotalMinutes % 60).padStart(2, "0")}00`;
  const stamp = (input.nowUtc ?? new Date().toISOString())
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DevLearner//Study sessions//EN",
    "CALSCALE:GREGORIAN",
  ];
  let sessionIndex = 0;
  for (let offset = 0; sessionIndex < weeks * days.length && offset < weeks * 7 + 7; offset += 1) {
    const date = addDays(input.todayIso, offset);
    if (!days.includes(parseDay(date).getUTCDay())) continue;
    const summary =
      sessionIndex === 0 && input.focusTitle
        ? `DevLearner session — ${input.focusTitle}`
        : "DevLearner session — continue your route";
    lines.push(
      "BEGIN:VEVENT",
      `UID:devlearner-session-${compactDate(date)}-${sessionIndex}@devlearner.co.in`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${compactDate(date)}T${startHour}0000`,
      `DTEND:${compactDate(date)}T${endTime}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText("Your DevLearner route: https://devlearner.co.in/mypath — one focused session, no catching-up debt.")}`,
      "END:VEVENT",
    );
    sessionIndex += 1;
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
};

export type ReminderPreference = {
  weeklyEmailNudge: boolean;
  updatedAt: string;
};

export const parseReminderPreference = (raw: string | null): ReminderPreference => {
  if (!raw) return { weeklyEmailNudge: false, updatedAt: "" };
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    return {
      weeklyEmailNudge: data.weeklyEmailNudge === true,
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
    };
  } catch {
    return { weeklyEmailNudge: false, updatedAt: "" };
  }
};
