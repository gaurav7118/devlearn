import { ArrowUpRight, CalendarDays, FolderKanban } from "lucide-react";
import Stat from "./Stat";
import CustomPathToday from "./CustomPathToday";
import DailyQuoteCard from "./DailyQuoteCard";
import type { Project } from "../types";

type Props = {
  dailyQuote: { quote: string; author: string };
  refreshQuote: (force?: boolean) => void;
  goal: string;
  projects: Project[];
  setPage: (page: string) => void;
};

export default function DashboardPage({ dailyQuote, refreshQuote, goal, projects, setPage }: Props) {
  const activeProjects = projects.filter((project) => project.status !== "Completed").length;
  const completedProjects = projects.length - activeProjects;

  return (
    <>
      <DailyQuoteCard quote={dailyQuote.quote} author={dailyQuote.author} onRefresh={() => refreshQuote(true)} />
      <div className="welcome-row">
        <div>
          <div className="eyebrow">YOUR WORKSPACE</div>
          <h1>Build your next level.</h1>
          <p>Your route, not everyone&apos;s roadmap — one focused step at a time.</p>
        </div>
        <button className="date-chip" onClick={() => setPage("mypath")}>
          <CalendarDays size={16} /> View roadmap <ArrowUpRight size={14} />
        </button>
      </div>
      <CustomPathToday setPage={setPage} />
      <div className="stats-grid">
        <Stat
          icon={<FolderKanban />}
          label="Active projects"
          value={String(activeProjects)}
          sub={completedProjects ? `${completedProjects} completed and ready to showcase` : "Build proof of your skills"}
          color="orange"
        />
        <Stat
          icon={<CalendarDays />}
          label="Weekly target"
          value={goal}
          sub="Flexible — no daily streak"
          color="green"
        />
      </div>
    </>
  );
}
