// Dear Days: Supabase client (single shared instance).
// supabase-js is pinned to an exact version. Never use @latest or a range.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

// Fail fast on a missing placeholder or a key that must never be in a browser.
// Error messages never print the key itself.
function assertSafeConfig() {
  if (!/^https:\/\/[a-z0-9]{10,}\.supabase\.co$/.test(SUPABASE_URL)) {
    throw new Error(
      "Dear Days: set SUPABASE_URL in js/config.js (https://<project-ref>.supabase.co, no trailing slash)."
    );
  }

  const key = SUPABASE_PUBLISHABLE_KEY;
  if (!key || key.includes("YOUR-")) {
    throw new Error("Dear Days: set SUPABASE_PUBLISHABLE_KEY in js/config.js.");
  }
  if (key.startsWith("sb_secret_")) {
    throw new Error("Dear Days: a SECRET key was found in config.js. Remove it and use the publishable key.");
  }

  // Legacy JWT-style keys: block service_role.
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))
      );
      if (payload.role === "service_role") {
        throw new Error("service_role");
      }
    } catch (e) {
      if (e.message === "service_role") {
        throw new Error("Dear Days: a service_role key was found in config.js. Remove it and use the publishable/anon key.");
      }
      // Unreadable payload: let Supabase reject it if it is invalid.
    }
  }
}

assertSafeConfig();

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true, // needed for email-confirmation and password-reset links
  },
});
