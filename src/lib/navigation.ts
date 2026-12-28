export const WORKSPACE_PAGES = [
  "overview",
  "mypath",
  "knowledge",
  "review",
  "settings",
  "privacy",
  "terms",
  // Landing page for weekly-email unsubscribe redirects; routable but
  // not in nav, noindex and absent from the sitemap.
  "unsubscribed",
  "sample-route",
  // SEO persona example routes (see PERSONA_ROUTES in lib/samplePlan).
  "ai-engineer-roadmap-for-freshers",
  "frontend-developer-to-ai-engineer-roadmap",
  "genai-at-work-roadmap",
  "ai-engineer-interview-prep-roadmap",
  "not-found",
] as const;

export type WorkspacePage = (typeof WORKSPACE_PAGES)[number];

/** Example-route pages (default + SEO personas); ids mirror PERSONA_ROUTES. */
export const PERSONA_PAGE_IDS = [
  "sample-route",
  "ai-engineer-roadmap-for-freshers",
  "frontend-developer-to-ai-engineer-roadmap",
  "genai-at-work-roadmap",
  "ai-engineer-interview-prep-roadmap",
] as const;

export const isPersonaPage = (page: string): boolean =>
  (PERSONA_PAGE_IDS as readonly string[]).includes(page);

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
 * Unknown routes resolve to a real not-found page (never a silent
 * redirect home, which masks broken/shared links).
 */
export function resolveWorkspacePage(pathname: string): WorkspacePage {
  const routePage = pathname.split("/").filter(Boolean).join("/");
  if (routePage === "" || routePage === "overview") return "overview";
  if (LEGACY_REDIRECTS.has(routePage)) return "mypath";
  return VALID_PAGES.has(routePage) ? (routePage as WorkspacePage) : "not-found";
}

/** Canonical URL path for a workspace page (legacy ids map to Roadmap). */
export function workspacePagePath(page: string): string {
  if (page === "overview" || page === "") return "/";
  if (LEGACY_REDIRECTS.has(page)) return "/mypath";
  return `/${page}`;
}

/**
 * Old HashRouter bookmarks (/#/mypath) -> clean path (/mypath).
 * Supabase auth fragments (#access_token=..., #error=...) are NOT routes
 * and return null so the auth flow is left untouched.
 */
export function legacyHashRedirect(hash: string, search = ""): string | null {
  if (!hash.startsWith("#/")) return null;
  const route = hash.slice(1);
  const [pathname, hashQuery = ""] = route.split("?", 2);
  const resolved = resolveWorkspacePage(pathname);
  const target = workspacePagePath(resolved);
  const query = hashQuery || search.replace(/^\?/, "");
  return query ? `${target}?${query}` : target;
}

/** Encode a deep link for the GitHub Pages 404 fallback (public/404.html). */
export function encodePagesFallback(pathname: string, search = "", hash = ""): string {
  const path = pathname.replace(/^\//, "").replace(/&/g, "~and~");
  const query = search.replace(/^\?/, "").replace(/&/g, "~and~");
  return `/?/${path}${query ? `&${query}` : ""}${hash}`;
}

/**
 * Decode the GitHub Pages fallback URL (/?mypath&x=1) back to the clean
 * deep link (/mypath?x=1). Returns null for ordinary URLs, including
 * Supabase auth callbacks (?code=... / #access_token=...).
 */
export function pagesFallbackRedirect(search: string, hash = ""): string | null {
  if (!search.startsWith("?/")) return null;
  const [pathPart, ...queryParts] = search.slice(2).split("&");
  const pathname = `/${pathPart.replace(/~and~/g, "&")}`;
  const query = queryParts.join("&").replace(/~and~/g, "&");
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}

/** Human label for breadcrumbs; legal pages are routable but not in nav. */
export const PAGE_LABELS: Record<WorkspacePage, string> = {
  overview: "Home",
  mypath: "Roadmap",
  knowledge: "Knowledge base",
  review: "Weekly review",
  settings: "Settings",
  privacy: "Privacy Policy",
  terms: "Terms of Service",
  unsubscribed: "Unsubscribed",
  "sample-route": "Example route",
  "ai-engineer-roadmap-for-freshers": "AI Engineer roadmap for freshers",
  "frontend-developer-to-ai-engineer-roadmap": "Frontend to AI Engineer roadmap",
  "genai-at-work-roadmap": "GenAI at work roadmap",
  "ai-engineer-interview-prep-roadmap": "AI interview prep roadmap",
  "not-found": "Page not found",
};

/** Per-page browser-tab title for orientation, history and screen readers. */
export const documentTitleForPage = (page: WorkspacePage): string =>
  page === "overview"
    ? "DevLearner · Your pace. Your path. Real progress."
    : `${PAGE_LABELS[page]} · DevLearner`;
