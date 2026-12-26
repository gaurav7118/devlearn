import type { LearnerProfile } from "../types";

/**
 * Who is looking at the workspace, and what the home screen should show.
 *
 * - "guest":  fresh visitor, not signed in, no saved route on this device.
 *             Sees a landing view, never anyone's personal data or stats.
 * - "local":  saved route/profile on this device, not signed in
 *             (local-first: plan first, sign-in to save/sync).
 * - "member": signed in; identity comes from the account.
 */
export type ViewerMode = "guest" | "local" | "member";

export interface ViewerInput {
  signedIn: boolean;
  /** Account display name from the auth provider, when signed in. */
  accountName?: string | null;
  accountEmail?: string | null;
  /** Saved learner profile on this device (onboarding answers), if any. */
  profile: LearnerProfile | null;
  hasSavedPath: boolean;
}

export interface ViewerState {
  mode: ViewerMode;
  displayName: string;
  subtitle: string;
  initial: string;
  /** Show personal stats (projects / weekly target) — only with real data. */
  showStats: boolean;
  /** Show export-backup affordances — only when there is data to export. */
  showBackup: boolean;
  /** Local-only notice ("Saved on this device · Sign in to sync"). */
  showLocalNotice: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  backend: "Backend developer",
  frontend: "Frontend developer",
  fullstack: "Full-stack developer",
  data: "Data / ML engineer",
  devops: "DevOps engineer",
  student: "Student",
  other: "Developer",
};

const BAND_LABELS: Record<string, string> = {
  student: "Student",
  "0-2": "0–2 years experience",
  "2-5": "2–5 years experience",
  "5+": "5+ years experience",
};

/** Subtitle derived from the learner's own onboarding answers. */
export const profileSubtitle = (profile: LearnerProfile): string => {
  const role = ROLE_LABELS[profile.currentRole] ?? "Developer";
  const band = BAND_LABELS[profile.experienceBand];
  return band && profile.currentRole !== "student" ? `${role} · ${band}` : role;
};

const initialOf = (name: string): string => name.trim().charAt(0).toUpperCase() || "D";

export const resolveViewer = (input: ViewerInput): ViewerState => {
  if (input.signedIn) {
    const name =
      input.accountName?.trim() ||
      input.accountEmail?.split("@")[0]?.trim() ||
      "Learner";
    return {
      mode: "member",
      displayName: name,
      subtitle: input.profile ? profileSubtitle(input.profile) : "Your learning workspace",
      initial: initialOf(name),
      showStats: true,
      showBackup: true,
      showLocalNotice: false,
    };
  }
  if (input.hasSavedPath && input.profile) {
    return {
      mode: "local",
      displayName: "Your route",
      subtitle: profileSubtitle(input.profile),
      initial: "R",
      showStats: true,
      showBackup: true,
      showLocalNotice: true,
    };
  }
  return {
    mode: "guest",
    displayName: "Guest",
    subtitle: "Your learning workspace",
    initial: "D",
    showStats: false,
    showBackup: false,
    showLocalNotice: false,
  };
};
