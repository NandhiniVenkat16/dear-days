// Dear Days: Home. A calm daily companion: greeting, reflection + mood, today's tasks, memories, a peek at Discover.
import { supabase } from "../supabase.js";
import { el, icon, MOODS, stateBox, skeletons } from "../ui.js";
import { listTasks, byTime } from "../api/task-api.js";
import { iso, nice } from "../lib/dates.js";
import { scheduleReminders } from "../lib/reminders.js";
import { REFLECTIONS, SAMPLE_TASKS, SAMPLE_POSTS } from "../lib/samples.js";
import { PRI, taskCard, openTaskSheet } from "./task-ui.js";
import { openMemorySheet } from "./create.js";
import { postTile } from "./discover.js";

const dayIndex = () => Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);

function hello(name) {
  const h = new Date().getHours();
  const n = name ? `, ${name}` : "";
  if (h < 5 || h >= 22) return [`Still up${n}?`, "Be gentle with yourself tonight."];
  if (h < 12) return [`Good morning${n} ☀️`, "A fresh day. A fresh beginning."];
  if (h < 17) return [`Good afternoon${n}`, "How's your day going?"];
  return [`Good evening${n}`, "Let's slow down a little."];
}

const sectionHead = (id, title, action) =>
  el("div", { class: "head-row" }, el("h2", { class: "section-title", id }, title), action);

function reflection(onSaved) {
  const idx = dayIndex() % REFLECTIONS.length;
  const q = REFLECTIONS[idx];
  let mood = null;
  const hint = el("p", { class: "hint-line", "aria-live": "polite" }, "How are you feeling?");
  const faces = Object.entries(MOODS).map(([key, m]) => {
    const b = el("button", {
      class: "face", type: "button", "aria-pressed": "false",
      onclick: () => {
        mood = key;
        faces.forEach((f) => f.setAttribute("aria-pressed", String(f === b)));
        hint.textContent = `Feeling ${m.label.toLowerCase()}. Add a line to remember it?`;
      },
    }, el("span", { "aria-hidden": "true" }, m.emoji), m.label);
    return b;
  });
  return el("section", { class: "reflect", "aria-labelledby": "rq" },
    el("p", { class: "label" }, "Today's reflection"),
    el("h2", { class: "q", id: "rq" }, q),
    hint,
    el("div", { class: "faces", role: "group", "aria-label": "How are you feeling?" }, ...faces),
    el("button", { class: "btn", type: "button", onclick: () => openMemorySheet({ prompt: q, promptId: idx, mood, onSaved }) }, icon("plus"), "Answer"));
}

function progress(tasks) {
  const done = tasks.filter((t) => t.status === "completed").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const ring = el("div", { class: "ring", role: "img", "aria-label": `${done} of ${tasks.length} tasks done` }, el("span", {}, `${pct}%`));
  ring.style.setProperty("--p", pct);
  return el("div", { class: "card plain prog" }, ring,
    el("div", {},
      el("h3", { class: "prog-title" }, tasks.length ? (done === tasks.length ? "All done. Lovely." : `${done} of ${tasks.length} done`) : "A fresh day"),
      el("div", { class: "row" },
        el("span", { class: "pill" }, `${tasks.filter((t) => t.status === "pending").length} pending`),
        el("span", { class: "pill" }, `${done} completed`))));
}

const sampleTask = (t) => {
  const card = el("article", { class: "card task sample" },
    el("span", { class: "check-btn", "aria-hidden": "true" }),
    el("div", {}, el("h3", {}, t.title), el("p", { class: "meta" }, `${PRI[t.priority][0]} priority · Example`)));
  card.style.setProperty("--c", PRI[t.priority][1]);
  return el("div", { class: "tl-row" }, el("span", { class: "tl-time" }, t.time), card);
};

function tasksBlock(session) {
  const body = el("div", { class: "stack" });
  let loaded = false;
  async function refresh() {
    if (!session) {
      body.replaceChildren(el("p", { class: "sample-note" }, "An example day. Add your own task to make it real."), ...SAMPLE_TASKS.map(sampleTask));
      return;
    }
    if (!loaded) body.replaceChildren(...skeletons(2));
    try {
      const today = iso();
      const [todays, overdue] = await Promise.all([
        listTasks((q) => q.eq("task_date", today)),
        listTasks((q) => q.lt("task_date", today).eq("status", "pending").limit(50)),
      ]);
      todays.sort(byTime);
      scheduleReminders(todays);
      loaded = true;
      body.replaceChildren(
        progress(todays),
        overdue.length ? el("a", { class: "msg ok nudge", href: "#/tasks" }, `${overdue.length} unfinished from earlier days. Wrap them up in My Tasks.`) : null,
        ...(todays.length
          ? todays.slice(0, 4).map((t) => el("div", { class: "tl-row" }, el("span", { class: "tl-time" }, t.start_time ? new Date(`1970-01-01T${t.start_time}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Anytime"), taskCard(t, refresh)))
          : [stateBox({ title: "Nothing planned yet", text: "Add one small thing and give today some shape.", actionLabel: "Add a task", onAction: () => openTaskSheet({ onSaved: refresh }) })]),
        todays.length > 4 ? el("a", { class: "link-btn", href: "#/tasks" }, `See all ${todays.length} tasks`) : null);
    } catch {
      body.replaceChildren(stateBox({ kind: "error", title: "Couldn't load your day", text: "Check your connection and try again.", actionLabel: "Try again", onAction: refresh }));
    }
  }
  refresh();
  const add = el("button", { class: "btn sm", type: "button", onclick: () => openTaskSheet({ onSaved: refresh }) }, icon("plus"), "Add");
  return el("section", { "aria-labelledby": "tasks-h" }, sectionHead("tasks-h", "Today", add), body);
}

function memories(session) {
  const list = el("div", { class: "strip" });
  async function refresh() {
    const write = () => openMemorySheet({ onSaved: refresh });
    if (!session) {
      list.replaceChildren(stateBox({ title: "Your memories will gather here", text: "Write a line about today and it will be waiting for you.", actionLabel: "Write a memory", onAction: write }));
      return;
    }
    try {
      const { data, error } = await supabase.from("entries").select("id,title,body,mood,entry_date")
        .order("entry_date", { ascending: false }).order("created_at", { ascending: false }).limit(6);
      if (error) throw error;
      list.replaceChildren(...(data.length ? data.map((e) => {
        const m = MOODS[e.mood];
        const c = el("article", { class: "memory" },
          el("p", { class: "meta" }, `${nice(e.entry_date)}${m ? ` · ${m.emoji} ${m.label}` : ""}`),
          el("h3", {}, e.title || (e.body.length > 40 ? `${e.body.slice(0, 40)}…` : e.body)),
          e.title && el("p", {}, e.body.length > 90 ? `${e.body.slice(0, 90)}…` : e.body));
        c.style.setProperty("--c", m ? m.color : "var(--sun)");
        return c;
      }) : [stateBox({ title: "No memories yet", text: "Answer today's reflection and it will show up here.", actionLabel: "Write a memory", onAction: write })]));
    } catch {
      list.replaceChildren(stateBox({ kind: "error", title: "Couldn't load your memories", text: "Check your connection and try again.", actionLabel: "Try again", onAction: refresh }));
    }
  }
  refresh();
  return { refresh, node: el("section", { "aria-labelledby": "mem-h" }, sectionHead("mem-h", "Memories"), list) };
}

export function renderToday({ session }) {
  const [hi, sub] = hello(session?.user.user_metadata?.display_name);
  const mem = memories(session);
  return el("div", { class: "stack" },
    el("header", { class: "hello" },
      el("p", { class: "date-line" }, nice(iso(), { weekday: "long", month: "long", day: "numeric" })),
      el("h1", { class: "page-title" }, hi),
      el("p", { class: "sub" }, sub)),
    reflection(mem.refresh),
    tasksBlock(session),
    mem.node,
    el("section", { "aria-labelledby": "disc-h" },
      sectionHead("disc-h", "Discover", el("a", { class: "link-btn", href: "#/discover" }, "See all")),
      el("div", { class: "strip" }, ...SAMPLE_POSTS.slice(0, 4).map(postTile)),
      el("p", { class: "sample-note" }, "Sample content")));
}
