// Dear Days: high-priority reminders. Simplest reliable version: the browser notifies while Dear Days
// is open (tab or installed app). No servers, no background push.
import { iso, clock } from "./dates.js";

let timers = [];
export const canNotify = () => "Notification" in window;
export const enableReminders = async () => (canNotify() ? Notification.requestPermission() : "unsupported");

export function scheduleReminders(tasks) {
  timers.forEach(clearTimeout);
  timers = [];
  if (!canNotify() || Notification.permission !== "granted") return;
  for (const t of tasks) {
    if (t.priority !== "high" || t.status !== "pending" || !t.start_time || t.task_date !== iso()) continue;
    const wait = new Date(`${t.task_date}T${t.start_time}`).getTime() - Date.now();
    if (wait > 0 && wait < 2 ** 31 - 1) {
      timers.push(setTimeout(() => new Notification("High priority task", { body: `${t.title} · ${clock(t.start_time)}` }), wait));
    }
  }
}
