// DevLearner delete-account Edge Function (Batch 4b).
//
// Deploy: Supabase dashboard -> Edge Functions -> Deploy new function
// -> name "delete-account" -> paste this file. SUPABASE_URL,
// SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are injected by
// Supabase; the service-role key must never leave the server.
//
// Behaviour: verifies the caller's JWT, deletes their synced rows
// (learner_core_state, user_progress, email_preferences,
// email_send_log), then deletes the auth user.
// Only the caller's own account can be deleted — the user id comes
// from the verified token, never from the request body.

import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return Response.json({ error: "method not allowed" }, { status: 405, headers: corsHeaders });
  }
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return Response.json({ error: "not authenticated" }, { status: 401, headers: corsHeaders });
  }
  const userId = userData.user.id;

  const admin = createClient(supabaseUrl, serviceRoleKey);
  // Rows first (learner_core_state also cascades from auth.users, but
  // user_progress may not, so delete explicitly and check errors).
  for (const table of ["learner_core_state", "user_progress", "email_preferences", "email_send_log"]) {
    const { error } = await admin.from(table).delete().eq("user_id", userId);
    // Missing legacy table is fine; any other error aborts before the
    // auth user is removed so nothing is half-deleted silently.
    if (error && !/does not exist|schema cache/i.test(error.message)) {
      return Response.json(
        { error: `could not delete ${table}` },
        { status: 500, headers: corsHeaders },
      );
    }
  }
  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    return Response.json({ error: "could not delete account" }, { status: 500, headers: corsHeaders });
  }
  return Response.json({ deleted: true }, { headers: corsHeaders });
});
