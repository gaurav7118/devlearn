export const WORKSPACE_PAGES = [
  "overview",
  "mypath",
  "knowledge",
  "review",
  "settings",
  "privacy",
  "terms",
] as const;

export type WorkspacePage = (typeof WORKSPACE_PAGES)[number];

const VALID_PAGES = new Set<string>(WORKSPACE_PAGES);

/**
 * Legacy sections merged into the personal Roadmap: the fixed 24-week
 * roadmap, standalone Resources, Projects, and the static Interview prep
 * page (now the Prepare for AI interviews goal + per-skill briefs).
 * Old bookmarks for any of these land on the Roadmap.
 */
const LEGACY_REDIRECTS = new Set(["roadmap", "resources", "projects", "interview"]);

/**
 * Resolve a URL path to the workspace page that should render.
 * Returns null for unknown routes, which the caller sends home.
 */
export function resolveWorkspacePage(pathname: string): WorkspacePage | null {
  const routePage = pathname.split("/").filter(Boolean).join("/");
  if (routePage === "" || routePage === "overview") return "overview";
  if (LEGACY_REDIRECTS.has(routePage)) return "mypath";
  return VALID_PAGES.has(routePage) ? (routePage as WorkspacePage) : null;
}

/** Canonical URL path for a workspace page (legacy ids map to Roadmap). */
export function workspacePagePath(page: string): string {
  if (page === "overview" || page === "") return "/";
  if (LEGACY_REDIRECTS.has(page)) return "/mypath";
  return `/${page}`;
}
