import { useCallback, useEffect, useState } from "react";
import type { DailyQuote } from "../types";
import { fallbackQuotes } from "../data/seedData";
import { todayKey } from "../lib/date";
import { loadValue } from "../lib/progressStorage";

const QUOTE_ENDPOINT = "https://dummyjson.com/quotes/random";
const QUOTE_STORAGE_KEY = "devlearn-daily-quote";

function getFallbackQuote(): DailyQuote {
  return { ...fallbackQuotes[new Date().getDay()], date: todayKey() };
}

export function useDailyQuote() {
  const [quote, setQuote] = useState<DailyQuote>(
    () => loadValue<DailyQuote | null>(QUOTE_STORAGE_KEY, null) ?? getFallbackQuote(),
  );

  const refreshQuote = useCallback(async (force = false) => {
    const today = todayKey();
    const cached = loadValue<DailyQuote | null>(QUOTE_STORAGE_KEY, null);

    if (!force && cached?.date === today) {
      setQuote(cached);
      return;
    }

    try {
      const response = await fetch(QUOTE_ENDPOINT);
      if (!response.ok) throw new Error("Quote service unavailable");

      const result: unknown = await response.json();
      if (
        typeof result !== "object" ||
        result === null ||
        !("quote" in result) ||
        typeof result.quote !== "string"
      ) {
        throw new Error("Quote service returned an invalid response");
      }

      const author = "author" in result && typeof result.author === "string"
        ? result.author
        : "Unknown";
      const nextQuote: DailyQuote = { quote: result.quote, author, date: today };
      setQuote(nextQuote);
      localStorage.setItem(QUOTE_STORAGE_KEY, JSON.stringify(nextQuote));
    } catch {
      const fallback = getFallbackQuote();
      setQuote(fallback);
      localStorage.setItem(QUOTE_STORAGE_KEY, JSON.stringify(fallback));
    }
  }, []);

  useEffect(() => {
    void refreshQuote();
  }, [refreshQuote]);

  return { dailyQuote: quote, refreshQuote };
}
