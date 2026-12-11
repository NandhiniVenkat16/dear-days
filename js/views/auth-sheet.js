// Dear Days: the friendly sign-in prompt guests see only when they try to save something.
// Whatever they were working on is kept in this browser (dd-draft) and reopened after sign-in.
import { supabase } from "../supabase.js";
import { el, field, setBusy, isBusy, dialog } from "../ui.js";
import { friendly } from "./auth.js";

export function openAuthSheet({ title = "Let's make this day yours.", text = "Create a free account to save your work and keep track of your progress.", draft = null } = {}) {
  if (draft) { try { localStorage.setItem("dd-draft", JSON.stringify(draft)); } catch { /* storage blocked: sign-in still works */ } }

  dialog((close) => {
    let signup = true;
    const body = el("div", { class: "sheet-body" });

    const inbox = (email) => body.replaceChildren(
      el("div", { class: "sheet-hero", "aria-hidden": "true" }),
      el("h2", { tabindex: "-1" }, "Check your inbox"),
      el("p", { class: "muted" }, `We sent a confirmation link to ${email}. Open it, and what you were working on will be waiting for you.`),
      el("button", { class: "btn", type: "button", onclick: close }, "Got it"));

    function draw() {
      const email = field({ id: "a-email", label: "Email", type: "email", autocomplete: "email", required: true });
      const pw = field({ id: "a-pw", label: "Password", type: "password", required: true, minlength: 8, autocomplete: signup ? "new-password" : "current-password", hint: signup ? "At least 8 characters." : null });
      const submit = el("button", { class: "btn", type: "submit" }, signup ? "Create free account" : "Log in");
      const slot = el("div", { "aria-live": "polite" });

      const form = el("form", {
        onsubmit: async (e) => {
          e.preventDefault();
          if (isBusy(submit)) return;
          slot.replaceChildren(); setBusy(submit, true);
          const creds = { email: email.input.value.trim(), password: pw.input.value };
          try {
            if (signup) {
              const { data, error } = await supabase.auth.signUp({ ...creds, options: { emailRedirectTo: location.origin + location.pathname } });
              if (error) throw error;
              if (!data.session) return inbox(creds.email);
            } else {
              const { error } = await supabase.auth.signInWithPassword(creds);
              if (error) throw error; // on success app.js closes this sheet
            }
          } catch (err) {
            slot.replaceChildren(el("p", { class: "msg err" }, friendly(err)));
          }
          setBusy(submit, false);
        },
      }, email.root, pw.root, slot, submit);

      body.replaceChildren(
        el("div", { class: "sheet-hero", "aria-hidden": "true" }),
        el("h2", { tabindex: "-1" }, signup ? title : "Welcome back"),
        el("p", { class: "muted" }, signup ? text : "Log in and we'll pick up where you left off."),
        form,
        el("div", { class: "row" },
          el("button", { class: "link-btn", type: "button", onclick: () => { signup = !signup; draw(); body.querySelector("h2").focus(); } }, signup ? "Already have an account? Log in" : "New here? Create an account"),
          el("button", { class: "link-btn", type: "button", onclick: close }, "Maybe later")),
      );
    }
    draw();
    return body;
  });
}
