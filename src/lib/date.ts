export const todayKey = (): string => new Date().toLocaleDateString("sv-SE");

export const addMonths = (date: string, months: number): string => {
  const value = new Date(`${date}T12:00:00`);
  value.setMonth(value.getMonth() + months);
  return value.toLocaleDateString("sv-SE");
};

export const formatDate = (value: string): string =>
  new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    day: "numeric", month: "short", year: "numeric",
  });

export const defaultGoalPlan = () => {
  const startDate = todayKey();
  return { startDate, targetDate: addMonths(startDate, 6) };
};
