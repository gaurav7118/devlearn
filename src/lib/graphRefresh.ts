/**
 * Saved paths record the skill-graph version they were generated from.
 * When the curriculum ships a newer graph, existing learners should be
 * offered a refresh (re-plan pinning completions) instead of silently
 * keeping stale routes/resources forever.
 */
export const needsGraphRefresh = (
  path: { graphVersion?: string } | null | undefined,
  currentGraphVersion: string,
): boolean =>
  Boolean(path && path.graphVersion && path.graphVersion !== currentGraphVersion);
