// Dear Days: boot, hash router and app shell. Guests can explore everything; sign-in is asked for only when saving.
import { supabase } from "./supabase.js";
import { el, icon, stateBox, toast } from "./ui.js";
import { renderAuth } from "./views/auth.js";
import { renderToday } from "./views/today.js";
import { renderTasks } from "./views/tasks.js";
import { renderDiscover } from "./views/discover.js";
import { renderCreate, openMemorySheet } from "./views/create.js";
import { renderMe } from "./views/me.js";
import { openTaskSheet } from "./views/task-ui.js";
import { applyTheme } from "./lib/theme.js";

const app = document.getElementById("app");
const initialHash = location.hash; // may carry email-confirmation tokens or errors

const NAV = [["home", "Home"], ["tasks", "Tasks"], ["discover", "Discover"], ["create", "Create"], ["profile", "Profile"]];
const VIEWS = { home: renderToday, tasks: renderTasks, discover: renderDiscover, create: renderCreate, profile: renderMe };

applyTheme(); // boot.js already applied it before first paint
let session = null;
let notice = null; // message shown on the full-page auth screen (e.g. expired email link)

const routeOf = () => location.hash.replace(/^#\/?/, "").split(/[/?]/)[0] || "home";
const go = (hash) => (location.hash === hash ? render() : (location.hash = hash));

function render() {
  const route = routeOf();
  if (session && route === "auth") return go("#/home");
  if (route !== "auth" && !VIEWS[route]) return go("#/home");

  app.replaceChildren();
  if (route === "auth") {
    document.title = "Log in · Dear Days";
    app.append(renderAuth({ notice }));
    notice = null;
    return;
  }

  const nav = el("nav", { class: "nav", "aria-label": "Main" },
    el("a", { class: "brand", href: "#/home" }, el("i", { "aria-hidden": "true" }), "Dear Days"),
    ...NAV.map(([id, label]) =>
      el("a", { class: `tab${id === "create" ? " create" : ""}`, href: `#/${id}`, "aria-current": id === route ? "page" : null }, icon(id), el("span", {}, label))));

  const main = el("main", { id: "main", tabindex: "-1" }, VIEWS[route]({ session }));
  app.append(el("div", { class: "shell" }, nav, main));
  document.title = `${NAV.find(([id]) => id === route)[1]} · Dear Days`;
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

// After sign-in, reopen whatever the person was saving (they confirm the save themselves).
function resumeDraft() {
  try {
    const raw = localStorage.getItem("dd-draft");
    if (!raw || !session) return;
    localStorage.removeItem("dd-draft");
    const { kind, data } = JSON.parse(raw);
    if (kind === "task") openTaskSheet({ draft: data, onSaved: render });
    if (kind === "memory") openMemorySheet({ draft: data, onSaved: render });
  } catch { /* unreadable draft: ignore */ }
}

async function boot() {
  let welcome = false;
  try {
    const { data, error } = await supabase.auth.getSession(); // waits for any email-link tokens in the URL
    if (error) throw error;
    session = data.session;
  } catch {
    app.replaceChildren(stateBox({ kind: "error", title: "Couldn't start Dear Days", text: "Check your connection, then reload the page.", actionLabel: "Reload", onAction: () => location.reload() }));
    return;
  }

  if (/[#&](access_token|error)=/.test(initialHash)) { // returning from an email link
    const params = new URLSearchParams(initialHash.slice(1));
    history.replaceState(null, "", location.pathname + location.search + (session ? "#/home" : "#/auth"));
    if (session) welcome = true;
    else notice = { kind: "err", text: `${params.get("error_description") || "That email link didn't work."} Log in, or sign up again to get a new link.` };
  }

  supabase.auth.onAuthStateChange((_event, next) => {
    const changed = (next?.user?.id ?? null) !== (session?.user?.id ?? null);
    session = next;
    if (!changed) return;
    setTimeout(() => {
      document.querySelectorAll("dialog.sheet").forEach((d) => d.close()); // closes the sign-in prompt
      if (!next) return go("#/home");
      if (routeOf() === "auth") go("#/home"); else render();
      resumeDraft();
    }, 0);
  });

  window.addEventListener("hashchange", render);
  document.querySelector(".skip")?.addEventListener("click", (e) => {
    e.preventDefault(); // "#main" would otherwise be read as a route
    document.getElementById("main")?.focus();
  });

  render();
  if (welcome) toast("Email confirmed. Welcome to Dear Days!");
  resumeDraft();
}

boot();
