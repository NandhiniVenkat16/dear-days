// Dear Days: My Tasks. Filter by Today (with day picker), Upcoming, Previous, Completed and Pending.
import { el, icon, stateBox, skeletons } from "../ui.js";
import { listTasks, byTime } from "../api/task-api.js";
import { iso, addDays, nice } from "../lib/dates.js";
import { taskCard, openTaskSheet } from "./task-ui.js";

const FILTERS = [["today", "Today"], ["upcoming", "Upcoming"], ["previous", "Previous"], ["completed", "Completed"], ["pending", "Pending"]];
const EMPTY = {
  today: "Nothing planned for this day.", upcoming: "No upcoming tasks yet.", previous: "No earlier tasks.",
  completed: "Finished tasks will collect here.", pending: "Nothing pending. Nicely done!",
};

export function renderTasks({ session } = {}) {
  if (!session) {
    return el("div", { class: "stack" },
      el("h1", { class: "page-title" }, "My Tasks"),
      stateBox({ title: "Your tasks will live here", text: "Add a task to get started. We'll ask you to create a free account so it's saved and waiting for you tomorrow.", actionLabel: "Add a task", onAction: () => openTaskSheet({}) }));
  }
  let filter = "today";
  let day = iso();
  const list = el("div", { class: "stack" });
  const tabs = el("div", { class: "seg", role: "group", "aria-label": "Filter tasks" });
  const dayNav = el("div", { class: "row day-nav" });

  const QUERY = {
    today: (q) => q.eq("task_date", day),
    upcoming: (q) => q.gt("task_date", iso()).order("task_date").limit(200),
    previous: (q) => q.lt("task_date", iso()).order("task_date", { ascending: false }).limit(200),
    completed: (q) => q.eq("status", "completed").order("task_date", { ascending: false }).limit(200),
    pending: (q) => q.eq("status", "pending").order("task_date", { nullsFirst: false }).limit(200),
  };

  function drawChrome() {
    tabs.replaceChildren(...FILTERS.map(([id, label]) =>
      el("button", { type: "button", "aria-pressed": String(id === filter), onclick: () => { filter = id; if (id === "today") day = iso(); drawChrome(); refresh(); } }, label)));
    const step = (n) => () => { day = addDays(day, n); drawChrome(); refresh(); };
    const picker = el("input", { type: "date", "aria-label": "Jump to a date", value: day, onchange: (e) => { if (e.target.value) { day = e.target.value; drawChrome(); refresh(); } } });
    dayNav.replaceChildren(...(filter === "today" ? [
      el("button", { class: "btn ghost sm", type: "button", "aria-label": "Previous day", onclick: step(-1) }, "‹"),
      el("strong", {}, day === iso() ? "Today" : nice(day, { weekday: "long", month: "short", day: "numeric" })),
      el("button", { class: "btn ghost sm", type: "button", "aria-label": "Next day", onclick: step(1) }, "›"),
      picker] : []));
  }

  async function refresh() {
    list.setAttribute("aria-busy", "true");
    if (!list.querySelector(".task")) list.replaceChildren(...skeletons(3));
    try {
      const tasks = (await listTasks(QUERY[filter])).sort(byTime);
      if (!tasks.length) {
        list.replaceChildren(stateBox({ title: EMPTY[filter], text: "Tasks you add show up here.", actionLabel: "Add a task", onAction: () => openTaskSheet({ date: filter === "today" ? day : iso(), onSaved: refresh }) }));
      } else {
        const groups = Map.groupBy ? Map.groupBy(tasks, (t) => t.task_date ?? "none") : tasks.reduce((m, t) => m.set(t.task_date ?? "none", [...(m.get(t.task_date ?? "none") ?? []), t]), new Map());
        const out = [];
        for (const [date, items] of groups) {
          if (filter !== "today") out.push(el("h2", { class: "group" }, date === "none" ? "No date" : nice(date, { weekday: "long", month: "short", day: "numeric" })));
          out.push(...items.map((t) => taskCard(t, refresh)));
        }
        list.replaceChildren(...out);
      }
    } catch {
      list.replaceChildren(stateBox({ kind: "error", title: "Couldn't load your tasks", text: "Check your connection and try again.", actionLabel: "Try again", onAction: refresh }));
    }
    list.removeAttribute("aria-busy");
  }

  drawChrome();
  refresh();
  return el("div", { class: "stack" },
    el("header", { class: "head-row" }, el("h1", { class: "page-title" }, "My Tasks"),
      el("button", { class: "btn", type: "button", onclick: () => openTaskSheet({ date: filter === "today" ? day : iso(), onSaved: refresh }) }, icon("plus"), "Add task")),
    tabs, dayNav, list);
}
