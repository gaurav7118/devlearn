/**
 * Owner stamp for local data. Before this, signing out kept the local
 * roadmap and the next account to sign in on the same browser silently
 * claimed/merged it — one person's data could land in another's
 * account permanently. Now local data is stamped with the owning user
 * id; a different owner must explicitly choose what happens.
 */

export const LOCAL_OWNER_KEY = "devlearn.localOwner.v1";

/** What to do when device data belongs to a different account. */
export type LocalOwnerChoice = "account" | "device" | "merge";

export type LocalOwnerDecision =
  /** Safe to sync now (same owner, guest claim, or nothing local). */
  | { kind: "allow"; stampOwner: boolean }
  /** Pause sync until the user chooses. */
  | { kind: "prompt" };

/**
 * Pure decision logic.
 * - No local data worth protecting: allow, stamp this owner.
 * - No owner stamp (guest data, or pre-stamp existing user): claim
 *   smoothly, no prompt — this is the normal plan-first flow.
 * - Same owner: allow.
 * - Different owner with local data: prompt; never auto-merge.
 */
export const decideLocalOwner = (
  ownerId: string | null,
  userId: string,
  hasLocalData: boolean,
): LocalOwnerDecision => {
  if (!hasLocalData) return { kind: "allow", stampOwner: true };
  if (!ownerId) return { kind: "allow", stampOwner: true };
  if (ownerId === userId) return { kind: "allow", stampOwner: false };
  return { kind: "prompt" };
};

export const loadLocalOwnerId = (): string | null => {
  try {
    const value = localStorage.getItem(LOCAL_OWNER_KEY);
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
};

export const stampLocalOwnerId = (userId: string): void => {
  try {
    localStorage.setItem(LOCAL_OWNER_KEY, userId);
  } catch {
    // Storage blocked: sync still works; the prompt may reappear.
  }
};
