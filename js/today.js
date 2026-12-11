// Dear Days: Home. Today's progress, a timeline of today's tasks, and what's coming up.
import { supabase } from "../supabase.js";
import { el, icon, stateBox, skeletons } from "../ui.js";
import { listTasks, byTime } from "../api/tasks.js";
import { iso, nice } from "../lib/dates.js";
import { scheduleReminders } from "../lib/reminders.js";
import { taskCard, openTaskSheet } from "./task-ui.js";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

function progress(tasks) {
  const done = tasks.filter((t) => t.status === "completed").length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const ring = el("div", { class: "ring", role: "img", "aria-label": `${done} of ${tasks.length} tasks done` }, el("span", {}, `${pct}%`));
  ring.style.setProperty("--p", pct);
  return el("section", { class: "card plain prog", "aria-label": "Today's progress" }, ring,
    el("div", {},
      el("h2", {}, tasks.length ? `${done} of ${tasks.length} done` : "A fresh day"),
      el("div", { class: "row" },
        el("span", { class: "pill" }, `${tasks.filter((t) => t.status === "pending").length} pending`),
        el("span", { class: "pill" }, `${done} completed`))));
}

function timeline(tasks, refresh) {
  if (!tasks.length) {
    return stateBox({ title: "Nothing planned yet", text: "Add your first task and give today some shape.", actionLabel: "Add a task", onAction: () => openTaskSheet({ onSaved: refresh }) });
  }
  const rows = tasks.map((t) => el("div", { class: "tl-row" },
    el("span", { class: "tl-time" }, t.start_time ? new Date(`1970-01-01T${t.start_time}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Anytime"),
    taskCard(t, refresh)));
  return el("section", { "aria-labelledby": "tl-h" }, el("h2", { class: "section-title", id: "tl-h" }, "Today"), el("div", { class: "tl" }, ...rows));
}

export function renderToday({ session }) {
  const name = session.user.user_metadata?.display_name;
  const body = el("div", { class: "stack" });

  async function refresh() {
    body.setAttribute("aria-busy", "true");
    body.replaceChildren(...skeletons(3));
    try {
      const today = iso();
      const [todays, upcoming, overdue] = await Promise.all([
        listTasks((q) => q.eq("task_date", today)),
        listTasks((q) => q.gt("task_date", today).order("task_date").order("start_time", { nullsFirst: false }).limit(3)),
        listTasks((q) => q.lt("task_date", today).eq("status", "pending").limit(50)),
      ]);
      todays.sort(byTime);
      scheduleReminders(todays);
      body.replaceChildren(
        progress(todays),
        overdue.length ? el("a", { class: "msg ok nudge", href: "#/tasks" }, `${overdue.length} unfinished from earlier days. Wrap them up in My Tasks.`) : null,
        timeline(todays, refresh),
        upcoming.length ? el("section", { "aria-labelledby": "up-h" }, el("h2", { class: "section-title", id: "up-h" }, "Coming up"), el("div", { class: "stack" }, ...upcoming.map((t) => el("div", {}, el("p", { class: "meta group-date" }, nice(t.task_date)), taskCard(t, refresh))))) : null,
      );
    } catch {
      body.replaceChildren(stateBox({ kind: "error", title: "Couldn't load your day", text: "Check your connection and try again.", actionLabel: "Try again", onAction: refresh }));
    }
    body.removeAttribute("aria-busy");
  }

  const view = el("div", { class: "stack" },
    el("header", { class: "head-row" },
      el("div", {}, el("h1", { class: "page-title" }, name ? `${greeting()}, ${name}` : greeting()),
        el("p", { class: "date-line" }, nice(iso(), { weekday: "long", month: "long", day: "numeric" }))),
      el("button", { class: "btn", type: "button", onclick: () => openTaskSheet({ onSaved: refresh }) }, icon("plus"), "Add task")),
    body);
  refresh();
  return view;
}
