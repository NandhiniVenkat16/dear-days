// Dear Days: Discover. Editorial mosaic of SAMPLE content (clearly labelled). Real community posts come later.
import { el, icon } from "../ui.js";
import { SAMPLE_POSTS } from "../lib/samples.js";

const CATS = ["All", "Routines", "Travel", "Small wins", "Creative", "Growth"];

export function postTile(p) {
  return el("article", { class: `post tone-${p.tone} ${p.size ?? ""}` },
    el("i", { class: `glyph g-${p.glyph}`, "aria-hidden": "true" }),
    el("span", { class: "tag" }, p.cat),
    el("h3", {}, p.title),
    el("p", { class: "by" }, `${p.by} · sample`));
}

export function renderDiscover() {
  let cat = "All";
  const chips = el("div", { class: "seg", role: "group", "aria-label": "Filter by topic" });
  const grid = el("div", { class: "mosaic" });
  const draw = () => {
    chips.replaceChildren(...CATS.map((c) => el("button", { type: "button", "aria-pressed": String(c === cat), onclick: () => { cat = c; draw(); } }, c)));
    grid.replaceChildren(...SAMPLE_POSTS.filter((p) => cat === "All" || p.cat === cat).map(postTile));
  };
  draw();
  return el("div", { class: "stack" },
    el("header", {}, el("h1", { class: "page-title" }, "Discover"), el("p", { class: "sub" }, "Small moments, slow routines and quiet wins.")),
    el("p", { class: "sample-note" }, icon("discover"), "Sample content. Posts from real people arrive when sharing opens."),
    chips, grid);
}
