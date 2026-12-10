// Dear Days: Today dashboard. Reads only the signed-in user's entries (enforced by RLS).
import { supabase } from "../supabase.js";
import { el, icon, MOODS, stateBox, skeletons } from "../ui.js";

// Placeholder until the 60 real prompts arrive in the Today stage.
const PROMPT = "What small moment from today are you glad you noticed?";
const PATTERNS = ["pat-dots", "pat-stripes", "pat-rings"];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

function entryCard(entry, index) {
  const mood = MOODS[entry.mood];
  const card = el("article", { class: `card entry ${PATTERNS[index % PATTERNS.length]}` },
    el("p", { class: "meta" }, mood ? `${formatDate(entry.entry_date)} · ${mood.label}` : formatDate(entry.entry_date)),
    el("h3", {}, entry.title || "Untitled"),
    el("p", {}, entry.body.length > 140 ? `${entry.body.slice(0, 140)}…` : entry.body),
  );
  card.style.setProperty("--c", mood ? mood.color : "var(--grape)");
  return card;
}

async function loadRecent(list) {
  list.setAttribute("aria-busy", "true");
  list.replaceChildren(...skeletons(3));

  const { data, error } = await supabase
    .from("entries")
    .select("id,title,body,mood,entry_date")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(3);

  list.removeAttribute("aria-busy");

  if (error) {
    list.replaceChildren(stateBox({
      kind: "error",
      title: "Couldn't load your pages",
      text: "Check your connection and try again.",
      actionLabel: "Try again",
      onAction: () => loadRecent(list),
    }));
    return;
  }
  if (!data.length) {
    list.replaceChildren(stateBox({
      title: "Your first page is waiting",
      text: "Write a line or two about today. It only takes a minute.",
      actionLabel: "Write your first entry",
      href: "#/entry/new",
    }));
    return;
  }
  list.replaceChildren(...data.map(entryCard));
}

export function renderToday({ session }) {
  const name = session.user.user_metadata?.display_name;
  const list = el("div", { class: "grid", "aria-live": "polite" });

  const view = el("div", { class: "stack" },
    el("header", {}, el("h1", { class: "page-title" }, name ? `${greeting()}, ${name}` : greeting())),
    el("section", { class: "hero", "aria-labelledby": "prompt-label" },
      el("p", { class: "hero-label", id: "prompt-label" }, "Today's prompt"),
      el("p", { class: "q" }, PROMPT),
      el("a", { class: "btn light", href: "#/entry/new" }, icon("plus"), "Write about it"),
    ),
    el("section", { "aria-labelledby": "recent" },
      el("h2", { class: "section-title", id: "recent" }, "Recent pages"),
      list,
    ),
  );

  loadRecent(list);
  return view;
}
