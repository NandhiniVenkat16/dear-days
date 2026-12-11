// Dear Days: light / dark / system theme. The choice is saved in this browser only.
const KEY = "dd-theme";
export function getPref() {
  try { return localStorage.getItem(KEY) || "system"; } catch { return "system"; }
}
export function applyTheme(pref = getPref()) {
  const dark = pref === "dark" || (pref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}
export function setPref(pref) {
  try { localStorage.setItem(KEY, pref); } catch { /* storage blocked: theme still applies for this visit */ }
  applyTheme(pref);
}
