import { createClient } from "@supabase/supabase-js";
export const endpoint = "https://getglgbyjyxezkwsmlus.supabase.co";
export const publicKey = "sb_publishable_dbQVslfW88ma8ydztBPeNg_CGLPgnw0";
export const db = createClient(endpoint, publicKey, {
  auth: {
    flowType: "pkce",
    storageKey: "hypothesis-account",
    detectSessionInUrl: true,
  },
});
