import { createClient } from "@supabase/supabase-js";

// These are public client-side values. Row Level Security protects user data;
// never put a Supabase service_role/secret key in this file.
export const supabase = createClient(
  "https://iwwrftwpwqberwgshhku.supabase.co",
  "sb_publishable_33x3Gz0ZSLS16CnvPsj8Fw_EqpmZQH1",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
