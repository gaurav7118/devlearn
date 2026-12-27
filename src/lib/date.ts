/** Local calendar day (YYYY-MM-DD). Never derive "today" from UTC:
 *  between 00:00-05:30 IST the UTC date is still yesterday. */
export const todayKey = (now: Date = new Date()): string =>
  now.toLocaleDateString("sv-SE");

export const addDays = (date: string, days: number): string => {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return value.toISOString().slice(0, 10);
};

export const addMonths = (date: string, months: number): string => {
  const value = new Date(`${date}T12:00:00`);
  value.setMonth(value.getMonth() + months);
  return value.toLocaleDateString("sv-SE");
};

export const formatDate = (value: string): string =>
  value
    ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
        day: "numeric", month: "short", year: "numeric",
      })
    : "Not set";

export const createGoalPlan = (startDate = "", started = false) => ({
  startDate,
  targetDate: started && startDate ? addDays(startDate, 24 * 7) : "",
  started: Boolean(started && startDate),
});

export const defaultGoalPlan = () => createGoalPlan();
