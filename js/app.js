// Dear Days: boot, hash router, auth guard and app shell.
import { supabase } from "./supabase.js";
import { el, icon, stateBox, toast } from "./ui.js";
import { renderAuth } from "./views/auth.js";
import { renderToday } from "./views/today.js";
import { renderTasks } from "./views/tasks.js";
import { renderMe } from "./views/me.js";
import { applyTheme } from "./lib/theme.js";

const app = document.getElementById("app");
const initialHash = location.hash; // may carry email-confirmation tokens or errors

const NAV = [["home", "Home"], ["tasks", "My Tasks"], ["discover", "Discover"], ["profile", "Profile"]];
const SOON = { discover: "Discover" };

applyTheme(); // keep the theme in sync (boot.js already applied it before first paint)
let session = null;
let notice = null; // message shown on the auth screen (e.g. expired email link)

const routeOf = () => location.hash.replace(/^#\/?/, "").split(/[/?]/)[0] || "home";
const go = (hash) => (location.hash === hash ? render() : (location.hash = hash));

const soon = (title) =>
  el("section", { class: "stack" },
    el("h1", { class: "page-title" }, title),
    stateBox({ title: "Coming in the next build", text: "This screen isn't built yet. Your journal and account are not affected.", actionLabel: "Back to Today", href: "#/home" }));

function render() {
  const route = routeOf();

  // Auth guard: every route except #/auth needs a session.
  if (!session && route !== "auth") return go("#/auth");
  if (session && route === "auth") return go("#/home");
  if (session && !SOON[route] && !NAV.some(([id]) => id === route)) return go("#/home");

  app.replaceChildren();

  if (!session) {
    document.title = "Log in · Dear Days";
    app.append(renderAuth({ notice }));
    notice = null;
    return;
  }

  const view = route === "home" ? renderToday({ session })
             : route === "tasks" ? renderTasks()
             : route === "profile" ? renderMe({ session })
             : soon(SOON[route]);

  const nav = el("nav", { class: "nav", "aria-label": "Main" },
    el("a", { class: "brand", href: "#/home" }, el("i", { "aria-hidden": "true" }), "Dear Days"),
    ...NAV.map(([id, label]) =>
      el("a", { class: "tab", href: `#/${id}`, "aria-current": id === route ? "page" : null }, icon(id), el("span", {}, label))));

  const main = el("main", { id: "main", tabindex: "-1" }, view);
  app.append(el("div", { class: "shell" }, nav, main));

  document.title = `${NAV.find(([id]) => id === route)?.[1] ?? SOON[route]} · Dear Days`;
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

async function boot() {
  let welcome = false;
  try {
    // getSession() waits for supabase-js to finish reading any email-link tokens in the URL.
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    session = data.session;
  } catch {
    app.replaceChildren(stateBox({ kind: "error", title: "Couldn't start Dear Days", text: "Check your connection, then reload the page.", actionLabel: "Reload", onAction: () => location.reload() }));
    return;
  }

  // Returning from an email-confirmation link (tokens or an error arrive in the hash).
  if (/[#&](access_token|error)=/.test(initialHash)) {
    const params = new URLSearchParams(initialHash.slice(1));
    history.replaceState(null, "", location.pathname + location.search + (session ? "#/home" : "#/auth"));
    if (session) welcome = true;
    else notice = { kind: "err", text: `${params.get("error_description") || "That email link didn't work."} Log in, or sign up again to get a new link.` };
  }

  // Only react when the signed-in user actually changes (not on every token refresh).
  supabase.auth.onAuthStateChange((_event, next) => {
    const changed = (next?.user?.id ?? null) !== (session?.user?.id ?? null);
    session = next;
    if (changed) setTimeout(() => go(next ? "#/home" : "#/auth"), 0);
  });

  window.addEventListener("hashchange", render);
  document.querySelector(".skip")?.addEventListener("click", (e) => {
    e.preventDefault(); // "#main" would otherwise be read as a route
    document.getElementById("main")?.focus();
  });

  render();
  if (welcome) toast("Email confirmed. Welcome to Dear Days!");
}

boot();
