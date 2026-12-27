/** Desktop sidebar collapse preference (Phase 2d), persisted per device. */

export const SIDEBAR_COLLAPSED_KEY = "devlearner.sidebarCollapsed.v1";

export const parseSidebarCollapsed = (raw: string | null | undefined): boolean =>
  raw === "1" || raw === "true";

export const serializeSidebarCollapsed = (collapsed: boolean): string =>
  collapsed ? "1" : "0";

export const loadSidebarCollapsed = (): boolean => {
  try {
    return parseSidebarCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY));
  } catch {
    return false;
  }
};

export const saveSidebarCollapsed = (collapsed: boolean): void => {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, serializeSidebarCollapsed(collapsed));
  } catch {
    /* storage unavailable */
  }
};
