export type Task = { id: string; title: string; done: boolean };
export type Week = { week: number; title: string; focus: string; prerequisites?: string; tasks: Task[] };
export type Note = { id: string; title: string; category: string; body: string; date: string };
export type Project = { id: string; name: string; description: string; status: string; stack: string };
export type GoalPlan = { startDate: string; targetDate: string; started: boolean };
export type DailyQuote = { quote: string; author: string; date: string };
export type ProgressSnapshot = {
  weeks: Week[];
  notes: Note[];
  projects: Project[];
  goal: string;
  goalPlan?: GoalPlan;
  review: { wins: string; blockers: string; next: string };
  dsaDone: string[];
  deletedNoteIds?: string[];
  deletedProjectIds?: string[];
  taskUpdatedAt?: Record<string, string>;
};
