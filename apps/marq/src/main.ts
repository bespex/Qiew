import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";
import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { openUrl } from "@tauri-apps/plugin-opener";
import "github-markdown-css/github-markdown.css";
import "./styles.css";
import { setApp } from "@qiew/frame/app";
import { setExportContent } from "@qiew/frame/export";
import { drawDiagram, onDiagramThemeChange } from "@qiew/frame/mermaid";
import { onRevealRequest, revealElement, revealLaunchLine } from "@qiew/frame/launch";
import { openInitial } from "@qiew/frame/reveal";
import { closeSearch, initSearch, refreshSearch } from "@qiew/frame/search";
import { effectiveView } from "@qiew/frame/views";
import { initWide, layoutWide } from "./wide";
import { initSiblings, updateSiblings } from "./siblings";
import { initOutline, updateOutline } from "./outline";
import { initToolbar, setBackEnabled, updateToolbar } from "./toolbar";
import { initNotes, installNotes, resetNotes, restoreNotes } from "./notes";
import { afterRender, initAnnotate } from "./annotate-ui";
import { relocateBlock } from "./annotate";
import { drawMath, installMath, mathForExport } from "./math";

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

const MD_EXT = /\.(md|markdown|mdown|mkd)$/i;
const ABSOLUTE = /^([a-z][a-z0-9+.-]*:|\/\/)/i; // has a scheme or is protocol-relative

const md = new MarkdownIt({ html: true, linkify: true, typographer: false });

// GitHub-style heading ids, so in-document links like [x](#setup) work.
md.core.ruler.push("heading_ids", (state) => {
  const seen = new Map<string, number>();
  state.tokens.forEach((tok, i) => {
    if (tok.type !== "heading_open") return;
    const text = state.tokens[i + 1]?.content ?? "";
    const base = text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    tok.attrSet("id", n ? `${base}-${n}` : base);
  });
});

// Blocks remember the line of the Markdown file they start on, so a line can be shown (--line).
md.core.ruler.push("source_lines", (state) => {
  for (const tok of state.tokens) {
    if (tok.map && tok.nesting !== -1) tok.attrSet("data-line", String(tok.map[0] + 1));
  }
});

// Comments in the file (<!-- @ai: … -->) become marks in the margin.
installNotes(md);

// ```mermaid blocks become diagrams. Rendering leaves a placeholder that holds the source (shown
// until the diagram is drawn, and when it cannot be); drawDiagrams() draws them afterwards, because
// Mermaid draws asynchronously and is loaded only for documents that have diagrams.
const plainFence = md.renderer.rules.fence!;
md.renderer.rules.fence = (tokens, idx, options, env, self) => {
  const tok = tokens[idx];
  if (tok.info.trim().split(/\s+/)[0].toLowerCase() !== "mermaid") return plainFence(tokens, idx, options, env, self);
  const line = tok.attrGet("data-line");
  return `<div class="mermaid-block"${line ? ` data-line="${line}"` : ""}><pre class="mermaid-source"><code>${md.utils.escapeHtml(tok.content)}</code></pre></div>\n`;
};

// $…$, $$…$$ and ```math become formulas, drawn afterwards like the diagrams (see math.ts).
installMath(md);

const empty = document.getElementById("empty")!;
const article = document.getElementById("doc")!;
let current: Doc | null = null;
/** The text the page was rendered from last. */
let rendered = "";
/** The local images of the document shown: the file and the address as written. */
const localImages = new Map<HTMLImageElement, { file: string; src: string }>();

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

function joinPath(dir: string, rel: string): string {
  const sep = dir.includes("\\") && !dir.includes("/") ? "\\" : "/";
  const parts = dir.split(/[\\/]/);
  for (const seg of decodeURI(rel).split(/[\\/]/)) {
    if (seg === "..") parts.pop();
    else if (seg !== "." && seg !== "") parts.push(seg);
  }
  return parts.join(sep);
}

function render(doc: Doc, keepScroll: boolean) {
  const scroll = keepScroll ? window.scrollY : 0;
  // A live reload keeps the drawings that worked, to show them while a diagram has an error.
  if (!keepScroll) lastGood = [];
  resetNotes();
  article.innerHTML = DOMPurify.sanitize(md.render(doc.content));
  localImages.clear();

  // Relative images resolve against the Markdown file, served via asset://.
  article.querySelectorAll<HTMLImageElement>("img[src]").forEach((img) => {
    const src = img.getAttribute("src")!;
    if (ABSOLUTE.test(src)) return;
    const file = joinPath(doc.dir, src);
    localImages.set(img, { file, src });
    img.src = convertFileSrc(file);
  });
  // The same for <picture><source srcset="…">, e.g. a separate image for dark mode: a candidate is
  // "<url> [descriptor]", several are separated by commas.
  article.querySelectorAll<HTMLSourceElement>("source[srcset]").forEach((source) => {
    source.srcset = source
      .getAttribute("srcset")!
      .split(",")
      .map((candidate) => {
        const [url, ...descriptor] = candidate.trim().split(/\s+/);
        const resolved = ABSOLUTE.test(url) ? url : convertFileSrc(joinPath(doc.dir, url));
        return [resolved, ...descriptor].join(" ");
      })
      .join(", ");
  });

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
  restoreNotes((block) => relocateBlock(before, doc.content, block));
  drawDiagrams();
  drawMath(article).then((any) => {
    if (!any) return;
    refreshSearch();
    layoutWide();
  }).catch((err) => console.error(err));
}

// ---- Mermaid diagrams ---------------------------------------------------------------------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MAIQE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-7 7M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/></svg>`;

let drawPass = 0; // a pass overtaken by a newer render stops
/** The last drawing of every diagram that worked, by its place in the document. */
let lastGood: (string | undefined)[] = [];
let maiqe: Promise<boolean> | null = null;
/** Whether Maiqe is installed; asked once. */
const hasMaiqe = () => (maiqe ??= invoke<boolean>("has_viewer", { bin: "maiqe" }).catch(() => false));

async function drawDiagrams() {
  const pass = ++drawPass;
  const blocks = [...article.querySelectorAll<HTMLElement>(".mermaid-block")];
  if (!blocks.length) return;
  const handOver = await hasMaiqe();
  for (const [i, block] of blocks.entries()) {
    const source = block.querySelector(".mermaid-source")?.textContent ?? "";
    const { svg, error } = await drawDiagram(`marq-${pass}-${i}`, source);
    if (pass !== drawPass) return;
    if (svg) lastGood[i] = svg;
    const shown = svg ?? lastGood[i];
    if (shown) block.querySelector(".mermaid-source")?.remove();
    if (error) {
      const what = shown ? "This diagram has an error – showing the last version that worked" : "This diagram cannot be drawn";
      block.insertAdjacentHTML("afterbegin", `<pre class="mermaid-error"><b>${what}</b>${esc(error)}</pre>`);
    }
    if (shown) block.insertAdjacentHTML("beforeend", `<div class="mermaid-diagram">${shown}</div>`);
    if (shown && handOver) {
      block.insertAdjacentHTML(
        "beforeend",
        `<button class="mermaid-open" type="button" title="Open in Maiqe: zoom, move, save as SVG" aria-label="Open in Maiqe">${MAIQE_ICON}<span>Maiqe</span></button>`,
      );
    }
  }
  refreshSearch();
  layoutWide();
}

// The button on a diagram: the same file in Maiqe, at this diagram (its first line inside the fence).
article.addEventListener("click", (e) => {
  const btn = (e.target as Element).closest(".mermaid-open");
  const block = btn?.closest<HTMLElement>(".mermaid-block");
  if (!block) return;
  e.stopPropagation();
  const fence = Number(block.dataset.line);
  invoke("open_in_viewer", { bin: "maiqe", line: fence ? fence + 1 : null }).catch((err) => console.error(err));
});

onDiagramThemeChange(() => {
  if (!current) return;
  lastGood = [];
  render(current, true);
});

/**
 * What the HTML export is made of: the document as rendered, the styles and
 * the colour scheme. Local images are numbered; the backend embeds them.
 */
function exportContent(): string {
  const shown = [...article.querySelectorAll("img")];
  const copy = article.cloneNode(true) as HTMLElement;
  const images: { file: string; src: string }[] = [];
  copy.querySelectorAll("img").forEach((img, i) => {
    const local = localImages.get(shown[i]);
    if (!local) return;
    img.setAttribute("src", `qiew-embed:${images.length}`);
    images.push(local);
  });
  // The diagrams' buttons and the comments' marks belong to the window, not to the page.
  copy.querySelectorAll(".mermaid-open, .notes, .note-card").forEach((el) => el.remove());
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
 * scroll position, kept up to date while reading.
 */
interface NavState {
  path: string;
  idx: number;
  scroll: number;
}
history.scrollRestoration = "manual";
let navIdx = 0;

/**
 * Opens a file. "push" adds a history entry (links, drops), "replace" reuses
 * the current one (first file), "none" leaves history alone (Back/Forward).
 */
async function open(path: string, mode: "push" | "replace" | "none" = "push", scroll = 0) {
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
    revealLaunchLine(revealLine);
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
  open(st.path, "none", st.scroll);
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

// Links: anchors scroll, web links go to the browser, relative .md files open here.
article.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a");
  if (!a || !current) return;
  const href = a.getAttribute("href") ?? "";
  e.preventDefault();
  if (href.startsWith("#")) {
    document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
  } else if (/^(https?:|mailto:)/i.test(href)) {
    openUrl(href);
  } else if (!ABSOLUTE.test(href)) {
    const file = href.split("#")[0];
    if (MD_EXT.test(file)) open(joinPath(current.dir, file));
  }
});

getCurrentWebview().onDragDropEvent((event) => {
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

openInitial(empty, (path) => open(path, "replace"));
