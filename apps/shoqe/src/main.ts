/*
 * Shoqe – presentations written in Markdown, shown slide by slide (KONZEPT.md). Groundwork: it opens
 * a file, follows it and shows it through the shared Markdown pipeline as one page; slides,
 * layouts and scaling follow (stage E3). Toolbar, colour schemes, the About box, the pipeline and
 * the diagrams come from the frame, the same as in Marq.
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import "./styles.css";
import { setApp } from "@qiew/frame/app";
import { createDiagrams } from "@qiew/frame/diagrams";
import { plural } from "@qiew/frame/fragment";
import { onRevealRequest, revealElement, revealLaunchLine } from "@qiew/frame/launch";
import { createMarkdown, sanitize } from "@qiew/frame/markdown";
import { drawMath } from "@qiew/frame/math";
import { onDiagramThemeChange } from "@qiew/frame/mermaid";
import { openInitial } from "@qiew/frame/reveal";
import { closeSearch, initSearch, refreshSearch } from "@qiew/frame/search";
import { initToolbar, updateToolbar } from "@qiew/frame/toolbar";

setApp("shoqe");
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

const DROP_HERE = "Drop Presentation Here";
const MD_EXT = /\.(shoqe|md|markdown|mdown|mkd)$/i;

const md = createMarkdown();
const empty = document.getElementById("empty")!;
const page = document.getElementById("doc")!;
let current: Doc | null = null;

const diagrams = createDiagrams(page, "shoqe", refreshSearch);
initSearch(page);

/**
 * The text without its front matter (the block between `---` lines at the very start), which is
 * not a slide. Its lines stay as empty lines, so line numbers stay those of the file. Reading what
 * it says comes with the slides (stage E3).
 */
function withoutFrontMatter(text: string): string {
  const lines = text.split("\n");
  if (lines[0]?.replace(/^\uFEFF/, "").trim() !== "---") return text;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end < 0) return text;
  return lines.map((l, i) => (i <= end ? "" : l)).join("\n");
}

/** Slides so far: a line `---` that markdown-it reads as a rule (not in code, not a heading underline). */
function countSlides(text: string): number {
  const lines = text.split("\n");
  const rules = md.parse(text, {}).filter((t) => t.type === "hr" && t.map && lines[t.map[0]].trim() === "---");
  return text.trim() ? rules.length + 1 : 0;
}

function render(keepScroll: boolean) {
  if (!current) return;
  const scroll = keepScroll ? window.scrollY : 0;
  if (!keepScroll) diagrams.reset();
  const body = withoutFrontMatter(current.content);
  page.innerHTML = sanitize(md.render(body));
  empty.hidden = true;
  page.hidden = false;
  updateToolbar(current.content, plural(countSlides(body), "Slide"));
  window.scrollTo(0, scroll);
  refreshSearch();
  void diagrams.draw();
  drawMath(page).then((any) => any && refreshSearch()).catch((err) => console.error(err));
}

function showMessage(text: string, isError = false) {
  page.hidden = true;
  updateToolbar(null, "");
  closeSearch();
  empty.hidden = false;
  empty.textContent = text;
  empty.classList.toggle("error", isError);
}

async function open(path: string) {
  try {
    current = await invoke<Doc>("open_file", { path });
    render(false);
    revealLaunchLine(revealLine);
  } catch (err) {
    current = null;
    showMessage(`Datei konnte nicht gelesen werden:\n${err}`, true);
  }
}

/** Shows the block that holds line `n` of the file. */
function revealLine(n: number) {
  let hit: Element | null = null;
  for (const el of page.querySelectorAll("[data-line]")) {
    if (Number(el.getAttribute("data-line")) > n) break;
    hit = el;
  }
  if (hit) revealElement(hit);
}
onRevealRequest(revealLine);

onDiagramThemeChange(() => {
  diagrams.reset();
  render(true);
});

getCurrentWebview().onDragDropEvent((event) => {
  const p = event.payload;
  if (p.type === "enter" || p.type === "over") {
    document.body.classList.add("dragging");
    empty.textContent = DROP_HERE;
    empty.classList.remove("error");
    empty.hidden = false;
  } else {
    document.body.classList.remove("dragging");
    empty.hidden = current !== null;
    if (p.type === "drop") {
      const file = p.paths.find((f) => MD_EXT.test(f));
      if (file) open(file);
      else if (!current) showMessage("Nur Präsentationen und Markdown-Dateien, bitte.");
    }
  }
});

listen<Doc>("file-changed", ({ payload }) => {
  if (current && payload.path === current.path) {
    current = payload;
    render(true);
  }
});
listen<string>("open-file", ({ payload }) => open(payload));

openInitial(empty, open);
