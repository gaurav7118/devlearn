import type { SupabaseClient } from "@supabase/supabase-js";

// Public client-side values. Row Level Security protects user data;
// never put a Supabase service_role/secret key in this file.
const SUPABASE_URL = "https://iwwrftwpwqberwgshhku.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_33x3Gz0ZSLS16CnvPsj8Fw_EqpmZQH1";

let clientPromise: Promise<SupabaseClient> | null = null;

/**
 * Lazily load supabase-js so the guest landing bundle does not ship the
 * auth/database client before first paint. The chunk loads when the
 * session is restored (effect, after paint), on sign-in, or on sync —
 * signed-in users see no behaviour change beyond that first fetch.
 */
/**
 * True when this browser may hold a session or is returning from an
 * auth redirect, so the client chunk is worth loading. Pure guests
 * skip the download entirely until they tap sign-in.
 */
export function mayHaveSupabaseSession(
  storage: Pick<Storage, "length" | "key"> | null,
  search: string,
  hash: string,
): boolean {
  if (search.includes("code=") || hash.includes("access_token") || hash.includes("error=")) {
    return true;
  }
  if (!storage) return false;
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) return true;
  }
  return false;
}

export function getSupabase(): Promise<SupabaseClient> {
  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }),
  );
  return clientPromise;
}
