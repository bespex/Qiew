/**
 * Paging through the files of the directory the app shows (Marq: Markdown, Cusq: CSV), like a
 * photo viewer: the pager "‹ 3 / 12 ›" in the toolbar (`#sibling-tools`, base.css .tb-pager) and
 * ←/→ where nothing scrolls sideways; with `alt`, Alt+←/→ as well (the keys for "the next file"
 * where Alt+←/→ are not back and forward, as they are in Marq). Shown only where there is more
 * than one file. The backend's `sibling_files` names them.
 */
import { invoke } from "@tauri-apps/api/core";
import { matches, combos } from "./keys";

const $ = (id: string) => document.getElementById(id)!;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const name = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Alphabetically by file name, numbers by value; `current` is in the list even if it is hidden or gone. */
export function sortSiblings(files: string[], current: string): string[] {
  const all = files.includes(current) ? [...files] : [...files, current];
  return all.sort((a, b) => collator.compare(name(a), name(b)) || (a < b ? -1 : a > b ? 1 : 0));
}

let files: string[] = [];
let current: string | null = null;
let show: (path: string) => void = () => {};
let asked = 0; // an answer overtaken by a later question is dropped

function draw() {
  const i = current === null ? -1 : files.indexOf(current);
  $("sibling-tools").hidden = i < 0 || files.length < 2;
  if (i < 0) return;
  $("sibling-count").innerHTML = `<b>${i + 1}</b> / ${files.length}`;
  $("sibling-count").title = name(files[i]);
  ($("prev-file-btn") as HTMLButtonElement).disabled = i === 0;
  ($("next-file-btn") as HTMLButtonElement).disabled = i === files.length - 1;
}

/** To be called when another file is shown, or none (`null`). */
export async function updateSiblings(path: string | null) {
  current = path;
  const question = ++asked;
  const found = path === null ? [] : await invoke<string[]>("sibling_files", { path }).catch(() => []);
  if (question !== asked) return;
  files = path === null ? [] : sortSiblings(found, path);
  draw();
}

function page(step: -1 | 1) {
  const next = current === null ? undefined : files[files.indexOf(current) + step];
  if (next !== undefined) show(next);
}

/** Whether ←/→ scroll something here; then they are left to that. */
function scrollsSideways(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  const root = document.documentElement;
  return root.scrollWidth > root.clientWidth;
}

export function initSiblings(open: (path: string) => void, opts: { alt?: boolean } = {}) {
  show = open;
  $("prev-file-btn").addEventListener("click", () => page(-1));
  $("next-file-btn").addEventListener("click", () => page(1));
  // Files come and go while the window is in the background.
  window.addEventListener("focus", () => void updateSiblings(current));
  document.addEventListener("keydown", (e) => {
    if (opts.alt && !e.defaultPrevented) {
      const step = combos("prevFile").some((c) => matches(e, c)) ? -1 : combos("nextFile").some((c) => matches(e, c)) ? 1 : 0;
      if (step) {
        e.preventDefault();
        return page(step);
      }
    }
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const t = e.target;
    const typing = t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (typing || document.querySelector("dialog[open], .keys-help") || scrollsSideways(t)) return;
    e.preventDefault();
    page(e.key === "ArrowLeft" ? -1 : 1);
  });
}
