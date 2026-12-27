import { useCallback, useState } from "react";
import type { DailyQuote } from "../types";
import { fallbackQuotes } from "../data/seedData";
import { todayKey } from "../lib/date";

/**
 * One stable quote per calendar day. The previous random-quote fetch
 * could change the card between navigations; a deterministic local
 * rotation is calmer, works offline, and sends no third-party request.
 * The refresh button cycles locally for learners who want another.
 */
const quoteIndexForDate = (date: string): number => {
  const dayNumber = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  return Number.isNaN(dayNumber) ? 0 : Math.abs(dayNumber) % fallbackQuotes.length;
};

export function useDailyQuote() {
  const today = todayKey();
  const [offset, setOffset] = useState(0);
  const index = (quoteIndexForDate(today) + offset) % fallbackQuotes.length;
  const dailyQuote: DailyQuote = { ...fallbackQuotes[index], date: today };
  const refreshQuote = useCallback((force = false) => {
    if (force) setOffset((current) => current + 1);
  }, []);
  return { dailyQuote, refreshQuote };
}
