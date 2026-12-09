import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { initEscapeClose } from "./close";
import { showAbout } from "./about";
import { appId } from "./app";
import { initExport } from "./export";
import { onKeys, withKey } from "./keys";
import { reloadDocument } from "./reload";
import { AUTO } from "@bespex/themes";
import { VIEWS, applyView, onSystemThemeChange, saveView, storedView } from "./views";

const $ = (id: string) => document.getElementById(id)!;

let source = ""; // text of the open document, for "Copy to Clipboard"

const MENU_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="fill" cx="5.5" cy="12" r="1.6" /><circle class="fill" cx="12" cy="12" r="1.6" /><circle class="fill" cx="18.5" cy="12" r="1.6" /></svg>`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * The menu at the right edge of the toolbar, the same in every app: the colour
 * theme (a grid of tiles, each in its own theme) and the About box. An app that takes its colours from the document
 * (`data-no-themes` on the toolbar) has only the About box in it.
 */
function initMenu() {
  const right = document.querySelector("#toolbar .tb-right");
  if (!right) return;
  const themes = !$("toolbar").hasAttribute("data-no-themes");

  const part = el("div", "tb-part tb-menu");
  const btn = el("button", "tb-btn");
  btn.id = "menu-btn";
  btn.title = btn.ariaLabel = themes ? "Color Theme and About" : "About";
  btn.setAttribute("aria-haspopup", "menu");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = MENU_ICON;
  const menu = el("div", "tb-dropdown");
  menu.id = "menu";
  menu.setAttribute("role", "menu");
  menu.hidden = true;
  part.append(btn, menu);
  right.append(part);

  const setOpen = (open: boolean) => {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  };
  const markChecked = () => {
    const current = storedView() ?? "auto";
    menu.querySelectorAll<HTMLElement>("[data-value]").forEach((item) =>
      item.setAttribute("aria-checked", String(item.dataset.value === current)),
    );
  };

  if (themes) {
    menu.classList.add("has-themes");
    menu.append(el("div", "tb-menu-label", "Color Theme"));
    const grid = el("div", "tb-themes");
    grid.setAttribute("role", "group");
    grid.ariaLabel = "Color Theme";
    for (const v of VIEWS) {
      const item = el("button", "tb-theme");
      item.setAttribute("role", "menuitemradio");
      item.dataset.value = v.id;
      item.title = v.label;
      item.innerHTML = `${swatch(v.id)}<span class="tb-theme-name">${v.label}</span>`;
      item.addEventListener("click", () => {
        saveView(v.id);
        applyView(v.id === "auto" ? null : v.id);
        markChecked();
      });
      grid.append(item);
    }
    menu.append(grid, el("div", "tb-menu-sep"));
  }
  const about = el("button", "tb-item", `About ${document.title}`);
  about.setAttribute("role", "menuitem");
  about.addEventListener("click", () => {
    setOpen(false);
    showAbout();
  });
  menu.append(about);

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    setOpen(menu.hidden === true);
  });
  document.addEventListener("click", (e) => {
    if (!menu.hidden && !e.composedPath().includes(part)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      e.preventDefault();
      setOpen(false);
      btn.focus();
    }
  });

  if (!themes) return;
  applyView(storedView());
  markChecked();
  onSystemThemeChange(() => {
    if (!storedView()) {
      applyView(null);
      markChecked();
    }
  });
}

/**
 * A tile showing a theme in its own colours: ground, accent bar, two lines of text, a button.
 * "Automatic" shows the kit's light and dark theme side by side.
 */
export function swatch(id: string): string {
  const inner = `<i></i><i></i><b></b>`;
  if (id !== "auto") return `<span class="tb-sw" data-sx-theme="${id}">${inner}</span>`;
  return `<span class="tb-sw auto"><span class="half" data-sx-theme="${AUTO.light}">${inner}</span><span class="half" data-sx-theme="${AUTO.dark}">${inner}</span></span>`;
}

/** Shows the button's check mark for a moment (copied, saved). */
export function flashDone(btn: HTMLElement) {
  btn.classList.add("done");
  clearTimeout(Number(btn.dataset.doneTimer));
  btn.dataset.doneTimer = String(window.setTimeout(() => btn.classList.remove("done"), 1400));
}

function initCopy() {
  const btn = $("copy-btn");
  btn.addEventListener("click", async () => {
    try {
      await writeText(source);
      flashDone(btn);
    } catch (err) {
      console.error(`${appId()}: copy failed`, err);
    }
  });
}

/** The quote mark of CodeDeck's "Copy reference" (Lucide `quote`), and the tick once copied. */
const REFERENCE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" class="icon-copy"><path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" /><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" /></svg><svg viewBox="0 0 24 24" aria-hidden="true" class="icon-done"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>`;

/** What "Copy reference" copies; by default the path of the file shown (see `setReferenceSource`). */
let referenceSource: () => Promise<string | null> = () => invoke<string | null>("ai_reference").catch(() => null);
let reference: string | null = null;

/**
 * For an app whose document is not one file of the project (Dirq: the files of a patch): what
 * "Copy reference" copies instead, or null for no button. Asked after each render.
 */
export function setReferenceSource(source: () => Promise<string | null>) {
  referenceSource = source;
  void refreshReference();
}

/**
 * "Copy reference" for the chat of an AI session, as in CodeDeck: only when the program that started
 * the viewer named its project (`--reference-root`) and the document lies in it. Left of "Copy".
 */
function initReference() {
  const copy = document.getElementById("copy-btn");
  if (!copy) return;
  const btn = el("button", "tb-btn tb-ai");
  btn.id = "reference-btn";
  btn.title = btn.ariaLabel = "Copy Reference for the AI";
  btn.innerHTML = REFERENCE_ICON;
  btn.hidden = true;
  btn.addEventListener("click", async () => {
    if (!reference) return;
    try {
      await writeText(reference);
      flashDone(btn);
    } catch (err) {
      console.error(`${appId()}: copy failed`, err);
    }
  });
  copy.before(btn);
}

async function refreshReference() {
  const btn = document.getElementById("reference-btn");
  if (!btn) return;
  reference = await referenceSource();
  btn.hidden = !reference;
  btn.title = reference ? `Copy Reference for the AI: ${reference.split("\n")[0]}${reference.includes("\n") ? " …" : ""}` : "";
}

/** Lucide `rotate-cw`, drawn like the other toolbar icons. */
const RELOAD_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></svg>`;

/**
 * "Reload" at the left edge, as in a browser: beside "Back" where an app has one, else first. The
 * left group is about the file shown (back, the files beside it); there it is found, and the full
 * right group gets no fuller (user, 2026-12-09: not hidden in the menu). An app whose document a
 * reload cannot bring up to date says so with `data-no-reload` on the toolbar (Dirq: a piped diff
 * stays the same, the patch file itself is followed live, and a comment being written would be lost).
 */
function initReload() {
  if ($("toolbar").hasAttribute("data-no-reload")) return;
  // Hyqe and Trisq reload the page in their frame themselves (button and keys), which keeps the
  // window as it is; a second button and a second Ctrl+R handler would do the work twice.
  if (document.getElementById("reload-btn")) return;
  onKeys({ reload: reloadDocument });
  const left = document.querySelector("#toolbar .tb-left");
  if (!left) return;
  const btn = el("button", "tb-btn");
  btn.id = "reload-btn";
  btn.title = withKey("Reload", "reload");
  btn.ariaLabel = "Reload";
  btn.innerHTML = RELOAD_ICON;
  btn.addEventListener("click", reloadDocument);
  const back = document.getElementById("back-btn");
  if (back && left.contains(back)) {
    back.after(btn);
  } else {
    const part = el("div", "tb-part");
    part.append(btn);
    left.prepend(part);
  }
}

export function initToolbar() {
  initEscapeClose();
  initReload();
  initReference();
  initCopy();
  initExport();
  initMenu();
}

/**
 * Called after each render; `text` (what "Copy" hands out) is null when no
 * document is open. `foldable` is false where there is nothing to fold (raw
 * fallback view, apps without folding).
 */
export function updateToolbar(text: string | null, stats: string, foldable = false) {
  source = text ?? "";
  $("doc-tools").hidden = text === null;
  document.querySelectorAll<HTMLElement>(".needs-doc").forEach((el) => (el.hidden = text === null));
  const foldTools = document.getElementById("fold-tools");
  if (foldTools) foldTools.hidden = text === null || !foldable;
  $("stats").hidden = text === null;
  $("stats").textContent = stats;
  void refreshReference();
}
