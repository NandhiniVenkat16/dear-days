// Dear Days: Create. Write a memory (saved to the existing "entries" table) or plan a task.
// Video posts are NOT built yet: they need storage, moderation and safety tools first.
import { supabase } from "../supabase.js";
import { el, field, setBusy, isBusy, toast, dialog, MOODS } from "../ui.js";
import { iso } from "../lib/dates.js";
import { openAuthSheet } from "./auth-sheet.js";
import { openTaskSheet } from "./task-ui.js";

export function openMemorySheet({ prompt = null, promptId = null, mood = null, draft = null, onSaved } = {}) {
  dialog((close) => {
    const src = draft ?? {};
    let picked = src.mood ?? mood;
    const title = field({ id: "m-title", label: "Title (optional)", maxlength: 150 });
    const day = field({ id: "m-date", label: "Date", type: "date", required: true });
    title.input.value = src.title ?? "";
    day.input.value = src.entry_date ?? iso();
    const text = el("textarea", { id: "m-body", rows: 5, maxlength: 20000, required: true });
    text.value = src.body ?? "";

    const chips = Object.entries(MOODS).map(([key, m]) =>
      el("label", { class: "chip" },
        el("input", { type: "radio", name: "mood", value: key, checked: key === picked, onchange: () => { picked = key; } }),
        el("span", {}, `${m.emoji} ${m.label}`)));

    const slot = el("div", { "aria-live": "polite" });
    const show = (msg) => slot.replaceChildren(...(msg ? [el("p", { class: "msg err" }, msg)] : []));
    const save = el("button", { class: "btn", type: "submit" }, "Save memory");

    const form = el("form", {
      onsubmit: async (e) => {
        e.preventDefault();
        if (isBusy(save)) return;
        const row = { entry_date: day.input.value, title: title.input.value.trim() || null, body: text.value.trim(), mood: picked ?? null, prompt_id: promptId };
        if (!row.body) return show("Write a line or two first.");
        show(); setBusy(save, true);
        try {
          const { data: auth } = await supabase.auth.getSession();
          if (!auth.session) {
            setBusy(save, false); close();
            return openAuthSheet({ title: "Keep this memory safe", text: "Create a free account to save your memories. What you wrote is kept while you sign up.", draft: { kind: "memory", data: row } });
          }
          const { error } = await supabase.from("entries").insert(row);
          if (error) throw error;
          close(); toast("Saved to your memories."); onSaved?.(); // only after the database confirmed
        } catch { show("Couldn't save your memory. Check your connection and try again."); setBusy(save, false); }
      },
    },
      el("div", { class: "field" }, el("label", { for: "m-body" }, prompt ?? "What's on your mind?"), text),
      title.root, day.root,
      el("fieldset", { class: "pri" }, el("legend", {}, "How did it feel? (optional)"), el("div", { class: "row" }, ...chips)),
      slot,
      el("div", { class: "row" }, save, el("button", { class: "btn ghost", type: "button", onclick: close }, "Cancel")));

    return el("div", { class: "sheet-body" }, el("h2", {}, "New memory"), form);
  });
}

const card = (title, text, tone, onclick) =>
  el(onclick ? "button" : "div", { class: `create-card tone-${tone}`, type: onclick ? "button" : null, onclick, "aria-disabled": onclick ? null : "true" },
    el("h2", {}, title), el("p", {}, text), !onclick && el("span", { class: "tag" }, "Coming soon"));

export function renderCreate() {
  return el("div", { class: "stack" },
    el("header", {}, el("h1", { class: "page-title" }, "Create"), el("p", { class: "sub" }, "Capture a moment or give your day some shape.")),
    el("div", { class: "create-grid" },
      card("Write a memory", "A few lines about today. Private to you.", "sun", () => openMemorySheet({})),
      card("Plan a task", "Add something to your day.", "lav", () => openTaskSheet({})),
      card("Share a short video", "Video posts need safe storage and moderation tools first, so we're keeping this closed until they're ready.", "peach", null)));
}
