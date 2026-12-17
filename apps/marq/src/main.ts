import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { openUrl } from "@tauri-apps/plugin-opener";
import "github-markdown-css/github-markdown.css";
import "./styles.css";
import { setApp } from "@qiew/frame/app";
import { setExportContent } from "@qiew/frame/export";
import { onDiagramThemeChange } from "@qiew/frame/mermaid";
import { createDiagrams } from "@qiew/frame/diagrams";
import { ABSOLUTE, createMarkdown, joinPath, resolveImages, sanitize, type LocalImage } from "@qiew/frame/markdown";
import { drawMath, mathForExport } from "@qiew/frame/math";
import { onRevealRequest, revealElement, revealHeading, revealLaunchAnchor, revealLaunchLine } from "@qiew/frame/launch";
import { openInitial, reveal } from "@qiew/frame/reveal";
import { restoreAfterReload } from "@qiew/frame/reload";
import { closeSearch, initSearch, refreshSearch } from "@qiew/frame/search";
import { effectiveView } from "@qiew/frame/views";
import { initWide, layoutWide } from "./wide";
import { initSiblings, updateSiblings } from "@qiew/frame/siblings";
import { initOutline, updateOutline } from "./outline";
import { initToolbar, setBackEnabled, updateToolbar } from "./toolbar";
import { initNotes, installNotes, resetNotes, restoreNotes } from "@qiew/frame/md-annotate/notes";
import { afterRender, initAnnotate } from "./annotate-ui";
import { afterSendRender, initSend } from "./send-ui";
import { relocateBlock } from "@qiew/frame/md-annotate/annotate";

setApp("marq");
initToolbar();

interface Doc {
  path: string;
  dir: string;
  content: string;
  /** Opened with --annotate: comments may be written into the file. */
  annotate: boolean;
  /** The file can be written (only asked when `annotate`). */
  writable: boolean;
}

/** `marq --stdin`: what another program sends, without a file (backend `stdin.rs`). */
interface StdinSession {
  title: string;
  /** The latest document, if one came before the page was (re)loaded. */
  document: Doc | null;
  /** --annotate: blocks may be commented; the comments are sent, never written (send-ui.ts). */
  annotate: boolean;
  /** They have somewhere to go: CODEDECK_SOCKET and --id. */
  connected: boolean;
  /** --id, sent along as `doc`. */
  doc: string | null;
}

/** What the history and `current` call the document from standard input, which has no path. */
const STDIN = "<stdin>";

const MD_EXT = /\.(md|markdown|mdown|mkd)$/i;

const md = createMarkdown();
// Comments in the file (<!-- @ai: … -->) become marks in the margin.
installNotes(md);

const empty = document.getElementById("empty")!;
const article = document.getElementById("doc")!;
let current: Doc | null = null;
/** The text the page was rendered from last. */
let rendered = "";
/** The local images of the document shown: the file and the address as written. */
let localImages = new Map<HTMLImageElement, LocalImage>();

// Diagrams are drawn after rendering; then the page is searched and laid out again.
const diagrams = createDiagrams(article, "marq", () => {
  refreshSearch();
  layoutWide();
});

initSearch(article);
initOutline();
// Paging replaces the history entry: Back still leads to where a link came from.
initSiblings((path) => void open(path, "replace"));
initWide(article);
initNotes(article);
// Commenting (with --annotate): what was written is shown at once, without waiting for the reload.
initAnnotate(article, () => current, (content) => {
  if (!current) return;
  current = { ...current, content };
  render(current, true);
});

function render(doc: Doc, keepScroll: boolean) {
  const scroll = keepScroll ? window.scrollY : 0;
  // A live reload keeps the drawings that worked, to show them while a diagram has an error.
  if (!keepScroll) diagrams.reset();
  resetNotes();
  article.innerHTML = sanitize(md.render(doc.content));
  // Without a file (--stdin) relative images have nothing to be relative to.
  localImages = doc.dir ? resolveImages(article, doc.dir) : new Map();

  // Per document: a file opened by a link, or handed over again without --annotate, is read-only.
  document.body.classList.toggle("annotate", doc.annotate);
  document.body.classList.toggle("annotate-readonly", doc.annotate && !doc.writable);

  empty.hidden = true;
  article.hidden = false;
  updateToolbar(doc.content, article);
  updateOutline(article);
  window.scrollTo(0, scroll);
  refreshSearch();
  layoutWide();
  const before = rendered;
  rendered = doc.content;
  afterRender();
  afterSendRender();
  restoreNotes((block) => relocateBlock(before, doc.content, block));
  void diagrams.draw();
  drawMath(article).then((any) => {
    if (!any) return;
    refreshSearch();
    layoutWide();
  }).catch((err) => console.error(err));
}

onDiagramThemeChange(() => {
  if (!current) return;
  diagrams.reset();
  render(current, true);
});

/**
 * What the HTML export is made of: the document as rendered, the styles and
 * the colour theme. Local images are numbered; the backend embeds them.
 */
function exportContent(): string {
  const shown = [...article.querySelectorAll("img")];
  const copy = article.cloneNode(true) as HTMLElement;
  const images: LocalImage[] = [];
  copy.querySelectorAll("img").forEach((img, i) => {
    const local = localImages.get(shown[i]);
    if (!local) return;
    img.setAttribute("src", `qiew-embed:${images.length}`);
    images.push(local);
  });
  // The diagrams' buttons and the comments' marks belong to the window, not to the page.
  copy.querySelectorAll(".mermaid-open, .notes, .note-card, .sent-notes").forEach((el) => el.remove());
  mathForExport(copy);
  // A <source> for another image of the same picture would point into the app; the <img> stands for it.
  copy.querySelectorAll("source[srcset]").forEach((source) => {
    if (!/^(https?:|data:)/i.test(source.getAttribute("srcset")!.trim())) source.remove();
  });
  const css = [...document.styleSheets]
    .flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText);
      } catch {
        return []; // a sheet that may not be read
      }
    })
    .join("\n");
  return JSON.stringify({ html: copy.innerHTML, css, view: effectiveView(), images });
}
setExportContent(exportContent);

/** Shows the block that holds line `n` of the Markdown file. */
function revealLine(n: number) {
  let hit: Element | null = null;
  for (const el of article.querySelectorAll("[data-line]")) {
    if (Number(el.getAttribute("data-line")) > n) break;
    hit = el;
  }
  if (hit) revealElement(hit);
}
onRevealRequest(revealLine);

/** The heading with the id `id`, as a link names it (`#id`, also percent-encoded). */
function heading(id: string): HTMLElement | null {
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    // a lone % is part of the id
  }
  return document.getElementById(decoded);
}

function showMessage(text: string, isError = false) {
  article.hidden = true;
  updateToolbar(null, article);
  updateOutline(null);
  void updateSiblings(null);
  closeSearch();
  empty.hidden = false;
  empty.textContent = text;
  empty.classList.toggle("error", isError);
}

/*
 * Navigation history. Every opened file becomes an entry in the webview's own
 * history (pushState), so the context menu's "Back", the mouse back button,
 * Alt+Left and the toolbar button all go the same way. Entries carry the
 * scroll position, kept up to date while reading. A link to a heading of the
 * same file is an entry too, so Back leads to where it was clicked.
 */
interface NavState {
  path: string;
  idx: number;
  scroll: number;
}
history.scrollRestoration = "manual";
let navIdx = 0;

/** Notes where the page is now in its history entry, before leaving it. */
function keepScroll() {
  clearTimeout(scrollTimer);
  if (history.state) history.replaceState({ ...history.state, scroll: window.scrollY }, "");
}

/**
 * Opens a file. "push" adds a history entry (links, drops), "replace" reuses
 * the current one (first file), "none" leaves history alone (Back/Forward).
 * `anchor` is the heading to show (a link `file.md#id`).
 */
async function open(path: string, mode: "push" | "replace" | "none" = "push", scroll = 0, anchor = "") {
  try {
    const doc = await invoke<Doc>("open_file", { path });
    if (mode === "push" && history.state) {
      navIdx++;
      history.pushState({ path: doc.path, idx: navIdx, scroll: 0 } satisfies NavState, "");
    } else if (mode !== "none") {
      history.replaceState({ path: doc.path, idx: navIdx, scroll: 0 } satisfies NavState, "");
    }
    current = doc;
    void updateSiblings(doc.path);
    render(doc, false);
    window.scrollTo(0, scroll);
    const target = anchor && heading(anchor);
    if (target) revealHeading(target);
    revealLaunchLine(revealLine);
    revealLaunchAnchor((id) => {
      const el = heading(id);
      if (el) revealHeading(el);
    });
  } catch (err) {
    current = null;
    showMessage(`Datei konnte nicht gelesen werden:\n${err}`, true);
  }
  setBackEnabled(navIdx > 0);
}

window.addEventListener("popstate", (e) => {
  const st = e.state as NavState | null;
  if (!st?.path) return;
  navIdx = st.idx;
  // Within the file (a link to a heading): only the place changes.
  if (st.path === current?.path) {
    window.scrollTo(0, st.scroll);
    setBackEnabled(navIdx > 0);
  } else open(st.path, "none", st.scroll);
});

let scrollTimer: number | undefined;
window.addEventListener("scroll", () => {
  clearTimeout(scrollTimer);
  scrollTimer = window.setTimeout(() => {
    if (history.state) history.replaceState({ ...history.state, scroll: window.scrollY }, "");
  }, 150);
}, { passive: true });

document.addEventListener("keydown", (e) => {
  if (e.altKey && e.key === "ArrowLeft") history.back();
  else if (e.altKey && e.key === "ArrowRight") history.forward();
});
// Mouse back/forward buttons.
window.addEventListener("mouseup", (e) => {
  if (e.button === 3) history.back();
  else if (e.button === 4) history.forward();
});

// Links: anchors scroll, web links go to the browser, relative .md files open here, at the
// heading they name (file.md#id).
article.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a");
  if (!a || !current) return;
  const href = a.getAttribute("href") ?? "";
  e.preventDefault();
  if (href.startsWith("#")) {
    const el = heading(href.slice(1));
    if (!el || !history.state) return;
    keepScroll();
    navIdx++;
    history.pushState({ ...history.state, idx: navIdx } satisfies NavState, "");
    revealHeading(el);
    keepScroll();
    setBackEnabled(true);
  } else if (/^(https?:|mailto:)/i.test(href)) {
    openUrl(href);
  } else if (current.dir && !ABSOLUTE.test(href)) {
    const hash = href.indexOf("#");
    const file = hash < 0 ? href : href.slice(0, hash);
    if (!MD_EXT.test(file)) return;
    keepScroll();
    open(joinPath(current.dir, file), "push", 0, hash < 0 ? "" : href.slice(hash + 1));
  }
});

getCurrentWebview().onDragDropEvent((event) => {
  // The window shows what another program sends; a dropped file has no place in it.
  if (document.body.classList.contains("stdin")) return;
  const p = event.payload;
  if (p.type === "enter" || p.type === "over") {
    document.body.classList.add("dragging");
    empty.textContent = "Drop Markdown File Here";
    empty.classList.remove("error");
    empty.hidden = false;
  } else {
    document.body.classList.remove("dragging");
    empty.hidden = current !== null;
    if (p.type === "drop") {
      const file = p.paths.find((f) => MD_EXT.test(f));
      if (file) open(file);
      else if (!current) showMessage("Nur .md-Dateien, bitte.");
    }
  }
});

listen<Doc>("file-changed", ({ payload }) => {
  if (current && payload.path === current.path) {
    // Our own writing was shown already: the reload it causes brings nothing new.
    if (payload.content === current.content && payload.annotate === current.annotate && payload.writable === current.writable) return;
    current = payload;
    render(payload, true);
  }
});
listen<string>("open-file", ({ payload }) => open(payload));

/** Shows a document from standard input, in place of the one before. */
function showStdin(doc: Doc) {
  const first = current === null;
  if (!first && doc.content === current!.content) return;
  current = { ...doc, path: STDIN };
  if (first) history.replaceState({ path: STDIN, idx: 0, scroll: 0 } satisfies NavState, "");
  render(current, !first);
  if (first) {
    reveal();
    void restoreAfterReload();
  }
}

/** Started with --stdin: the documents come as events, the window has no file. */
function startStdin(session: StdinSession) {
  document.body.classList.add("stdin");
  empty.textContent = "Wartet auf den Inhalt …";
  // --annotate: comments go to the program that started Marq
  initSend(article, session, () => current?.content ?? "", layoutWide);
  if (session.document) showStdin(session.document);
}

// Listening first: a document that comes meanwhile is in the session or in the event.
listen<Doc>("stdin-document", ({ payload }) => {
  if (document.body.classList.contains("stdin")) showStdin(payload);
})
  .then(() => invoke<StdinSession | null>("stdin_session"))
  .catch(() => null)
  .then((session) => {
    if (session) startStdin(session);
    else void openInitial(empty, (path) => open(path, "replace"));
  });
