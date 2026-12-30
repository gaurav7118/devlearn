/**
 * Which dashboard stats have something real to say.
 *
 * Zero-value stats ("0% · 0 done · 0 projects · no streak") read as
 * failure, not information, so each stat stays hidden until the
 * progress behind it exists. PR #93 hid the Active-projects 0 and
 * weekly-target not-set tiles; this extends the same rule to the
 * Today card (percent / skills / projects / hours / streak) and to
 * the projects tile when only completed projects exist (it used to
 * show "Active projects 0" next to a completed count).
 */

export interface TodayStatInput {
  percent: number;
  skillsDone: number;
  skillsKnown: number;
  projectsDone: number;
  hoursDone: number;
  streak: number;
}

export interface TodayStatVisibility {
  showProgress: boolean;
  showSkills: boolean;
  showProjects: boolean;
  showHours: boolean;
  showStreak: boolean;
  /** Any stat worth showing; false means show next-step framing instead. */
  hasAny: boolean;
}

export const todayStatVisibility = (input: TodayStatInput): TodayStatVisibility => {
  const visibility = {
    showProgress: input.percent > 0,
    showSkills: input.skillsDone > 0 || input.skillsKnown > 0,
    showProjects: input.projectsDone > 0,
    showHours: input.hoursDone > 0,
    showStreak: input.streak > 0,
  };
  return { ...visibility, hasAny: Object.values(visibility).some(Boolean) };
};

export interface DashboardProjectsTile {
  label: string;
  value: string;
  sub: string;
}

export interface DashboardStatVisibility {
  /** Null when there are no projects at all — the tile stays hidden. */
  projectsTile: DashboardProjectsTile | null;
  showWeekly: boolean;
  hasAny: boolean;
}

export const dashboardStatVisibility = (input: {
  activeProjects: number;
  completedProjects: number;
  weeklyTargetSet: boolean;
}): DashboardStatVisibility => {
  const projectsTile: DashboardProjectsTile | null =
    input.activeProjects > 0
      ? {
          label: "Active projects",
          value: String(input.activeProjects),
          sub: input.completedProjects
            ? `${input.completedProjects} completed and ready to showcase`
            : "Build proof of your skills",
        }
      : input.completedProjects > 0
        ? {
            label: "Projects completed",
            value: String(input.completedProjects),
            sub: "Ready to showcase — build the next proof when you are ready",
          }
        : null;
  return {
    projectsTile,
    showWeekly: input.weeklyTargetSet,
    hasAny: projectsTile !== null || input.weeklyTargetSet,
  };
};
