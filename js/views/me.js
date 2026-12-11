// Dear Days: Profile. Account, theme, reminders and log out.
import { supabase } from "../supabase.js";
import { el, setBusy, isBusy, toast } from "../ui.js";
import { getPref, setPref } from "../lib/theme.js";
import { openAuthSheet } from "./auth-sheet.js";
import { canNotify, enableReminders } from "../lib/reminders.js";

const remindText = () => !canNotify() ? "This browser doesn't support notifications."
  : { granted: "On. You'll get a notification when a high-priority task starts, while Dear Days is open.",
      denied: "Blocked. Allow notifications for this site in your browser settings, then reload.",
      default: "Off. Turn on to be reminded when high-priority tasks start." }[Notification.permission];

export function renderMe({ session }) {
  const name = session?.user.user_metadata?.display_name;

  const logout = el("button", { class: "btn", type: "button" }, "Log out");
  logout.addEventListener("click", async () => {
    if (isBusy(logout)) return;
    setBusy(logout, true);
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) { setBusy(logout, false); toast("Couldn't log out. Please try again.", "err"); }
  });

  const pref = getPref();
  const themes = [["light", "Light"], ["dark", "Dark"], ["system", "Match my device"]].map(([key, label]) =>
    el("label", { class: "chip" },
      el("input", { type: "radio", name: "theme", value: key, checked: key === pref, onchange: () => setPref(key) }),
      el("span", {}, label)));

  const status = el("p", { class: "muted", "aria-live": "polite" }, remindText());
  const turnOn = el("button", { class: "btn", type: "button" }, "Turn on reminders");
  turnOn.addEventListener("click", async () => {
    await enableReminders();
    status.textContent = remindText();
    if (!canNotify() || Notification.permission !== "default") turnOn.remove();
  });
  const showTurnOn = canNotify() && Notification.permission === "default";

  return el("section", { class: "stack" },
    el("h1", { class: "page-title" }, "Profile"),
    session
      ? el("div", { class: "card plain stack" },
          el("div", {}, el("h2", {}, name || "Your account"), el("p", { class: "muted" }, session.user.email)), logout)
      : el("div", { class: "card plain stack" },
          el("div", {}, el("h2", {}, "Make Dear Days yours"), el("p", { class: "muted" }, "Create a free account to save tasks and memories, and pick up where you left off on any device.")),
          el("button", { class: "btn", type: "button", onclick: () => openAuthSheet({}) }, "Create account or log in")),
    el("div", { class: "card plain stack" }, el("h2", {}, "Appearance"), el("fieldset", { class: "pri" }, el("legend", { class: "hint" }, "Theme"), el("div", { class: "row" }, ...themes))),
    el("div", { class: "card plain stack" }, el("h2", {}, "High-priority reminders"), status, showTurnOn && turnOn),
    el("p", { class: "muted" }, "Recap history, journal entries and account deletion arrive in a later stage."),
  );
}
