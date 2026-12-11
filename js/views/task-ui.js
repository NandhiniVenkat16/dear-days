// Dear Days: shared task UI: task card, add/edit sheet, end-of-day outcome + reschedule dialog.
import { el, field, setBusy, isBusy, toast, dialog } from "../ui.js";
import { supabase } from "../supabase.js";
import { openAuthSheet } from "./auth-sheet.js";
import { createTask, updateTask, deleteTask } from "../api/task-api.js";
import { iso, addDays, clock } from "../lib/dates.js";

export const PRI = { high: ["High", "var(--coral)"], medium: ["Medium", "var(--sun)"], low: ["Low", "var(--mint)"] };
const CHEERS = ["Nice. One more done.", "Lovely. Keep going.", "That counts. Well done."];
const OUTCOME = { partial: "Partly done", not_done: "Not done" };

const choice = (label, sub, onclick) =>
  el("button", { class: "choice", type: "button", onclick }, el("strong", {}, label), el("span", { class: "muted" }, sub));

export function taskCard(t, onChange) {
  const done = t.status === "completed";
  const wrapUp = t.status === "pending" && t.task_date && t.task_date <= iso();
  const when = t.start_time ? `${clock(t.start_time)}${t.end_time ? ` – ${clock(t.end_time)}` : ""}` : "Anytime";
  const meta = [when, `${PRI[t.priority][0]} priority`, OUTCOME[t.status]].filter(Boolean).join(" · ");

  const check = el("button", {
    class: `check-btn${done ? " on" : ""}`, type: "button", "aria-pressed": String(done),
    "aria-label": `${done ? "Mark as not done:" : "Mark as completed:"} ${t.title}`,
    onclick: async () => {
      try {
        await updateTask(t.id, { status: done ? "pending" : "completed" });
        if (!done) { // saved for real, now celebrate (quietly)
          check.classList.add("on", "burst");
          toast(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
          await new Promise((r) => setTimeout(r, 450));
        }
        onChange();
      }
      catch { toast("Couldn't update the task. Try again.", "err"); }
    },
  });

  const card = el("article", { class: `card task st-${t.status}` },
    check,
    el("div", {}, el("h3", {}, t.title), el("p", { class: "meta" }, meta), t.notes && el("p", { class: "notes" }, t.notes)),
    el("div", { class: "task-actions" },
      wrapUp && el("button", { class: "link-btn", type: "button", onclick: () => openOutcome(t, onChange) }, "Wrap up"),
      el("button", { class: "link-btn", type: "button", onclick: () => openTaskSheet({ task: t, onSaved: onChange }) }, "Edit")),
  );
  card.style.setProperty("--c", PRI[t.priority][1]);
  return card;
}

export function openTaskSheet({ task = null, date = iso(), draft = null, onSaved } = {}) {
  dialog((close) => {
    const src = task ?? draft;
    const title = field({ id: "t-title", label: "Task title", required: true, maxlength: 150 });
    const day = field({ id: "t-date", label: "Date", type: "date", required: true });
    const start = field({ id: "t-start", label: "Start time (optional)", type: "time" });
    const end = field({ id: "t-end", label: "End time (optional)", type: "time" });
    title.input.value = src?.title ?? "";
    day.input.value = src?.task_date ?? date;
    start.input.value = src?.start_time?.slice(0, 5) ?? "";
    end.input.value = src?.end_time?.slice(0, 5) ?? "";

    let priority = src?.priority ?? "medium";
    const chips = Object.entries(PRI).map(([key, [label]]) =>
      el("label", { class: "chip" },
        el("input", { type: "radio", name: "priority", value: key, checked: key === priority, onchange: () => { priority = key; } }),
        el("span", {}, label)));
    const notes = el("textarea", { id: "t-notes", rows: 3, maxlength: 2000 });
    notes.value = src?.notes ?? "";

    const slot = el("div", { "aria-live": "polite" });
    const show = (text) => slot.replaceChildren(...(text ? [el("p", { class: "msg err" }, text)] : []));
    const save = el("button", { class: "btn", type: "submit" }, task ? "Save changes" : "Add task");

    const form = el("form", {
      onsubmit: async (e) => {
        e.preventDefault();
        if (isBusy(save)) return;
        const row = {
          title: title.input.value.trim(), task_date: day.input.value,
          start_time: start.input.value || null, end_time: end.input.value || null,
          notes: notes.value.trim() || null, priority,
        };
        if (!row.title) return show("Please give your task a title.");
        if (row.end_time && !row.start_time) return show("Add a start time, or clear the end time.");
        if (row.end_time && row.end_time <= row.start_time) return show("The end time must be after the start time.");
        show(); setBusy(save, true);
        try {
          // Guests can fill the sheet in; saving needs an account. Keep their work while they sign up.
          const { data: auth } = await supabase.auth.getSession();
          if (!auth.session) {
            setBusy(save, false); close();
            return openAuthSheet({
              title: "Let's make this day yours.",
              text: "Create a free account to save your tasks and keep track of your progress. Your task is kept safe while you sign up.",
              draft: { kind: "task", data: row },
            });
          }
          if (task) await updateTask(task.id, row); else await createTask(row);
          close(); toast(task ? "Task updated." : "Task added."); onSaved?.();
        } catch { show("Couldn't save. Check your connection and try again."); setBusy(save, false); }
      },
    },
      title.root, day.root,
      el("div", { class: "two" }, start.root, end.root),
      el("fieldset", { class: "pri" }, el("legend", {}, "Priority"), el("div", { class: "row" }, ...chips)),
      el("div", { class: "field" }, el("label", { for: "t-notes" }, "Notes (optional)"), notes),
      slot,
      el("div", { class: "row" }, save, el("button", { class: "btn ghost", type: "button", onclick: close }, "Cancel")),
    );

    const body = el("div", { class: "sheet-body" }, el("h2", {}, task ? "Edit task" : "New task"), form);
    if (task) {
      const del = el("button", { class: "btn danger", type: "button" }, "Delete task");
      let armed = false;
      del.addEventListener("click", async () => {
        if (!armed) { armed = true; del.textContent = "Tap again to delete"; return; }
        try { await deleteTask(task.id); close(); toast("Task deleted."); onSaved?.(); }
        catch { toast("Couldn't delete the task. Try again.", "err"); }
      });
      body.append(del);
    }
    return body;
  });
}

// End-of-day flow: step 1 outcome, step 2 (unfinished only) what to do next.
// The original task keeps its outcome; moving it creates a fresh pending copy, so history stays accurate.
export function openOutcome(task, onChange) {
  dialog((close) => {
    const body = el("div", { class: "sheet-body" });
    const render = (...kids) => { body.replaceChildren(...kids); body.querySelector("h2").focus(); };
    const finish = async (patch, copy) => {
      try { await updateTask(task.id, patch); if (copy) await createTask(copy); close(); onChange(); }
      catch { toast("Couldn't save that. Try again.", "err"); }
    };
    const copyFor = (d) => ({
      title: task.title, task_date: d, start_time: task.start_time, end_time: task.end_time,
      notes: task.notes, priority: task.priority, rescheduled_from: task.id,
    });

    const next = (status) => {
      const pick = el("input", { type: "date", "aria-label": "Pick another date", value: addDays(iso(), 2) });
      render(
        el("h2", { tabindex: "-1" }, "What should happen next?"),
        choice("Move to tomorrow", "A new copy appears tomorrow", () => finish({ status }, copyFor(addDays(iso(), 1)))),
        el("div", { class: "row" }, pick,
          el("button", { class: "btn", type: "button", onclick: () => pick.value && finish({ status }, copyFor(pick.value)) }, "Move to this date")),
        choice("Leave unscheduled", "Keeps it in Pending with no date", () => finish({ status }, copyFor(null))),
        choice("Decide later", "Just record how it went", () => finish({ status })),
      );
    };

    render(
      el("h2", { tabindex: "-1" }, "How did it go?"),
      el("p", { class: "muted" }, task.title),
      choice("Completed", "All done", () => finish({ status: "completed" })),
      choice("Partly completed", "Some progress", () => next("partial")),
      choice("Not completed", "Didn't get to it", () => next("not_done")),
    );
    return body;
  });
}
