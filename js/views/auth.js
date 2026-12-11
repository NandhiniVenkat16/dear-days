// Dear Days: log in / sign up screen.
// Navigation after success is handled by the auth listener in app.js.
import { supabase } from "../supabase.js";
import { el, field, setBusy, isBusy } from "../ui.js";

export function friendly(err) {
  const code = err?.code || "";
  const msg = (err?.message || "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "That email and password don't match. Check them and try again.";
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return "Confirm your email first. Open the link we sent you, then log in.";
  if (code === "weak_password") return "Choose a stronger password with at least 8 characters.";
  if (err?.status === 429 || code.includes("rate_limit")) return "Too many attempts. Wait a minute, then try again.";
  if (err?.name === "AuthRetryableFetchError" || msg.includes("fetch")) return "Can't reach Dear Days. Check your connection and try again.";
  return "Something went wrong. Please try again.";
}

export function renderAuth({ notice } = {}) {
  let mode = "login";
  const card = el("div", { class: "auth-card card plain" });

  function focusHeading() {
    card.querySelector("h2")?.focus();
  }

  function showInbox(email) {
    card.replaceChildren(
      el("h2", { tabindex: "-1" }, "Check your inbox"),
      el("p", {}, `We sent a confirmation link to ${email}. Open it on this device to start your first page.`),
      el("button", { class: "btn", type: "button", onclick: () => { mode = "login"; draw(); focusHeading(); } }, "Back to log in"),
    );
    focusHeading();
  }

  function draw(initialMsg) {
    const signup = mode === "signup";
    const slot = el("div", { class: "msg-slot", "aria-live": "polite" });
    const show = (kind, text) => slot.replaceChildren(...(text ? [el("p", { class: `msg ${kind}` }, text)] : []));
    if (initialMsg) show(initialMsg.kind, initialMsg.text);

    const name = field({ id: "name", label: "First name (optional)", autocomplete: "given-name", maxlength: 50 });
    const email = field({ id: "email", label: "Email", type: "email", autocomplete: "email", required: true });
    const password = field({
      id: "password", label: "Password", type: "password", required: true, minlength: 8,
      autocomplete: signup ? "new-password" : "current-password",
      hint: signup ? "At least 8 characters." : null,
    });
    const reveal = el("input", { type: "checkbox", id: "showpw", onchange: () => { password.input.type = reveal.checked ? "text" : "password"; } });
    const submit = el("button", { class: "btn", type: "submit" }, signup ? "Create account" : "Log in");

    const form = el("form", {
      onsubmit: async (e) => {
        e.preventDefault();
        if (isBusy(submit)) return;
        show();
        setBusy(submit, true);
        const creds = { email: email.input.value.trim(), password: password.input.value };
        try {
          if (signup) {
            const display = name.input.value.trim();
            const { data, error } = await supabase.auth.signUp({
              ...creds,
              options: {
                emailRedirectTo: location.origin + location.pathname,
                data: display ? { display_name: display } : {},
              },
            });
            if (error) throw error;
            if (!data.session) showInbox(creds.email); // email confirmation required
          } else {
            const { error } = await supabase.auth.signInWithPassword(creds);
            if (error) throw error;
          }
        } catch (err) {
          show("err", friendly(err));
        } finally {
          setBusy(submit, false);
        }
      },
    },
      signup && name.root,
      email.root,
      password.root,
      el("label", { class: "check", for: "showpw" }, reveal, "Show password"),
      submit,
    );

    const switcher = el("button", {
      class: "link-btn", type: "button",
      onclick: () => { mode = signup ? "login" : "signup"; draw(); focusHeading(); },
    }, signup ? "Have an account? Log in" : "New here? Create an account");

    card.replaceChildren(
      el("h2", { tabindex: "-1" }, signup ? "Start your journal" : "Welcome back"),
      slot, form, switcher,
      el("a", { class: "link-btn", href: "#/home" }, "Keep exploring"),
    );
  }

  draw(notice);

  return el("div", { class: "auth" },
    el("aside", { class: "auth-art" },
      el("span", { class: "shape sh1", "aria-hidden": "true" }),
      el("span", { class: "shape sh2", "aria-hidden": "true" }),
      el("span", { class: "shape sh3", "aria-hidden": "true" }),
      el("span", { class: "shape sh4", "aria-hidden": "true" }),
      el("h1", {}, "Dear Days"),
      el("p", {}, "A little page for every day."),
    ),
    el("main", { class: "auth-panel", id: "main", tabindex: "-1" }, card),
  );
}
