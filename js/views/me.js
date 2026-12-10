// Dear Days: account screen (log out for now; deletion and export come later).
import { supabase } from "../supabase.js";
import { el, setBusy, isBusy, toast } from "../ui.js";

export function renderMe({ session }) {
  const name = session.user.user_metadata?.display_name;

  const logout = el("button", { class: "btn", type: "button" }, "Log out");
  logout.addEventListener("click", async () => {
    if (isBusy(logout)) return;
    setBusy(logout, true);
    // "local" signs out this device only. app.js sends the person to the log in screen.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      setBusy(logout, false);
      toast("Couldn't log out. Please try again.", "err");
    }
  });

  return el("section", { class: "stack" },
    el("h1", { class: "page-title" }, "Me"),
    el("div", { class: "card plain stack" },
      el("div", {},
        el("h2", {}, name || "Your account"),
        el("p", { class: "muted" }, session.user.email),
      ),
      logout,
    ),
    el("p", { class: "muted" }, "Profile editing, data export and account deletion arrive in a later stage."),
  );
}
