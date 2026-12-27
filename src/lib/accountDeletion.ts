/**
 * Self-service account/data deletion (Batch 4b).
 *
 * Flow: Settings danger zone -> export-first prompt -> type DELETE ->
 * Supabase Edge Function `delete-account` (service role, server-side
 * only) deletes the caller's learner_core_state + user_progress rows
 * and then the auth user. The client never holds a service-role key.
 *
 * If the function is not deployed yet (or errors), the UI falls back
 * honestly: clear local data, sign out, and offer a prefilled email to
 * support — it never claims the account was deleted when it was not.
 */

export const DELETE_CONFIRM_PHRASE = "DELETE";
export const DELETE_ACCOUNT_FUNCTION = "delete-account";
export const SUPPORT_EMAIL = "support@devlearner.co.in";

export const isDeleteConfirmed = (typed: string): boolean =>
  typed.trim() === DELETE_CONFIRM_PHRASE;

export type DeletionOutcome =
  | { status: "deleted" }
  | { status: "fallback"; reason: string };

/** Classify an Edge Function invoke result without leaking internals. */
export const classifyDeletionResult = (
  error: { message?: string; status?: number } | null | undefined,
  data: unknown,
): DeletionOutcome => {
  if (!error && data && typeof data === "object" && (data as { deleted?: unknown }).deleted === true) {
    return { status: "deleted" };
  }
  const message = error?.message ?? "";
  if (/not found|404|failed to send|fetch/i.test(message) || error?.status === 404) {
    return {
      status: "fallback",
      reason: "Self-service deletion is not switched on yet on the server.",
    };
  }
  return {
    status: "fallback",
    reason: "The server could not complete deletion just now.",
  };
};

export const deletionRequestMailto = (accountEmail?: string | null): string => {
  const subject = encodeURIComponent("Delete my DevLearner account and data");
  const body = encodeURIComponent(
    `Please delete my DevLearner account${accountEmail ? ` (${accountEmail})` : ""} and all synced data. I understand this cannot be undone.`,
  );
  return `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
};
