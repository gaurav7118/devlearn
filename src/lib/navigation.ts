export const WORKSPACE_PAGES = [
  "overview",
  "mypath",
  "knowledge",
  "projects",
  "resources",
  "interview",
  "review",
  "settings",
] as const;

export type WorkspacePage = (typeof WORKSPACE_PAGES)[number];

const VALID_PAGES = new Set<string>(WORKSPACE_PAGES);

/**
 * Resolve a URL path to the workspace page that should render.
 * The legacy fixed 24-week roadmap now lives inside the personal Roadmap
 * (the custom-path page), so old /roadmap bookmarks redirect there.
 * Returns null for unknown routes, which the caller sends home.
 */
export function resolveWorkspacePage(pathname: string): WorkspacePage | null {
  const routePage = pathname.split("/").filter(Boolean).join("/");
  if (routePage === "" || routePage === "overview") return "overview";
  if (routePage === "roadmap") return "mypath";
  return VALID_PAGES.has(routePage) ? (routePage as WorkspacePage) : null;
}

/** Canonical URL path for a workspace page (legacy ids map to Roadmap). */
export function workspacePagePath(page: string): string {
  if (page === "overview" || page === "") return "/";
  if (page === "roadmap") return "/mypath";
  return `/${page}`;
}
