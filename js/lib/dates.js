// Dear Days: local-date helpers. Dates are plain "YYYY-MM-DD" strings in the person's own timezone.
const pad = (n) => String(n).padStart(2, "0");
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(s, n) {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
}
export const nice = (s, opts = { weekday: "short", month: "short", day: "numeric" }) =>
  new Date(`${s}T00:00:00`).toLocaleDateString(undefined, opts);
export const clock = (t) =>
  new Date(`1970-01-01T${t}`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
