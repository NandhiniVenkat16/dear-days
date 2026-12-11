// Dear Days: small, reusable UI helpers. All user text goes through textContent
// (via el()), never innerHTML. The only innerHTML below is constant icon markup.

export const MOODS = {
  joyful:   { label: "Joyful",   color: "#FFC83D" },
  calm:     { label: "Calm",     color: "#35C6A5" },
  grateful: { label: "Grateful", color: "#FF8DBB" },
  excited:  { label: "Excited",  color: "#FF6F59" },
  tired:    { label: "Tired",    color: "#9B8CFF" },
  anxious:  { label: "Anxious",  color: "#4DA3FF" },
  sad:      { label: "Sad",      color: "#7C8DB5" },
  angry:    { label: "Angry",    color: "#E5484D" },
};

// el("div", { class: "x", onclick: fn }, "text", childNode, ...)
export function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val == null || val === false) continue;
    if (key === "class") node.className = val;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), val);
    else node.setAttribute(key, val === true ? "" : val);
  }
  node.append(...kids.flat().filter((k) => k != null && k !== false));
  return node;
}

const ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>',
  timeline: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  recap: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  create: '<path d="M12 5v14M5 12h14"/>',
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
  discover: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
};

export function icon(name) {
  const span = el("span", { class: "ico", "aria-hidden": "true" });
  span.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${ICONS[name] ?? ""}</svg>`;
  return span;
}

export function toast(text, kind = "ok") {
  const t = el("div", { class: `toast ${kind}` }, text);
  document.getElementById("toasts")?.append(t);
  setTimeout(() => t.remove(), 4500);
}

// Busy buttons stay focusable (aria-disabled, not disabled) so keyboard focus is not lost.
export function setBusy(btn, busy) {
  btn.setAttribute("aria-busy", String(busy));
  btn.setAttribute("aria-disabled", String(busy));
}
export const isBusy = (btn) => btn.getAttribute("aria-busy") === "true";

export function field({ id, label, type = "text", autocomplete, required, minlength, maxlength, hint }) {
  const input = el("input", { id, name: id, type, autocomplete, required, minlength, maxlength, "aria-describedby": hint ? `${id}-hint` : null });
  const root = el("div", { class: "field" }, el("label", { for: id }, label), input, hint && el("span", { class: "hint", id: `${id}-hint` }, hint));
  return { root, input };
}

// Empty and error states. Errors announce themselves to screen readers.
export function stateBox({ kind = "empty", title, text, actionLabel, onAction, href }) {
  const action = actionLabel && (href
    ? el("a", { class: "btn", href }, actionLabel)
    : el("button", { class: "btn", type: "button", onclick: onAction }, actionLabel));
  return el("div", { class: `state ${kind}`, role: kind === "error" ? "alert" : null }, el("h2", {}, title), el("p", {}, text), action);
}

export const skeletons = (n = 3) =>
  Array.from({ length: n }, () => el("div", { class: "skeleton", "aria-hidden": "true" }));

const EMOJI = { joyful: "😄", calm: "😌", grateful: "🥰", excited: "🤩", tired: "😴", anxious: "😟", sad: "😢", angry: "😠" };
for (const [key, emoji] of Object.entries(EMOJI)) MOODS[key].emoji = emoji;

// Native <dialog>: focus trap, Esc to close and screen-reader support come for free.
// Becomes a bottom sheet on phones (see .sheet in app.css).
export function dialog(build) {
  const d = el("dialog", { class: "sheet" });
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  d.append(build(() => d.close()));
  document.body.append(d);
  d.showModal();
  return d;
}
