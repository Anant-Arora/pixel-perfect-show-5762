import { createClient } from "@supabase/supabase-js";

export const demoMode = import.meta.env.DEV && import.meta.env["VITE_DEV_DEMO"] === "true";
const url = demoMode ? "http://127.0.0.1:54321" : import.meta.env["VITE_SUPABASE_URL"];
const key = demoMode ? "offline-demo" : import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
if (!key || key.startsWith("sb_secret_") || !url)
  throw new Error("Public Supabase configuration required");
if (import.meta.env.PROD && new URL(url).protocol !== "https:")
  throw new Error("HTTPS provider required");
export const storageKey = "cashronicle-auth-v2";
export const supabase = createClient(url, key, {
  auth: {
    storageKey,
    persistSession: !demoMode,
    autoRefreshToken: !demoMode,
    detectSessionInUrl: !demoMode,
    flowType: "pkce",
  },
  ...(demoMode
    ? {
        global: {
          fetch: async () => {
            throw new Error("Offline demo");
          },
        },
      }
    : {}),
});
