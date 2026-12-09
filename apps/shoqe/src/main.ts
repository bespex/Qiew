/*
 * Shoqe – presentations written in Markdown, shown slide by slide (KONZEPT.md). Putting it together:
 * open and follow the file, build the deck (deck.ts), the slides (slides.ts) and the stage that
 * scales them (stage.ts). Toolbar, colour themes, the About box, the Markdown pipeline and the
 * diagrams come from the frame, the same as in Marq.
 *
 * Going from slide to slide here is the bare minimum (arrows, Page keys, Home/End); playing a talk
 * (full screen, presenter, numbers, the strip of slides) comes with stage E5.
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { openUrl } from "@tauri-apps/plugin-opener";
import "./styles.css";
import { setApp } from "@qiew/frame/app";
import { createDiagrams } from "@qiew/frame/diagrams";
import { KEYS, matches } from "@qiew/frame/keys";
import { onRevealRequest, revealLaunchLine } from "@qiew/frame/launch";
import { ABSOLUTE, createMarkdown } from "@qiew/frame/markdown";
import { relocateBlock } from "@qiew/frame/md-annotate/annotate";
import { initNotes, installNotes, resetNotes, restoreNotes } from "@qiew/frame/md-annotate/notes";
import { drawMath } from "@qiew/frame/math";
import { onDiagramThemeChange } from "@qiew/frame/mermaid";
import { openInitial } from "@qiew/frame/reveal";
import { initToolbar, updateToolbar } from "@qiew/frame/toolbar";
import { type Deck, buildDeck, slideAt } from "./deck";
import { initPlay } from "./play";
import { initThumbs } from "./thumbs";
import { afterGo, afterRender, initAnnotate, placeMarks, typing } from "./annotate-ui";
import { markDark, renderSlides, resolveImages } from "./slides";
import { createStage } from "./stage";
import { type Look, applyLook, effective, initLookMenu, loadOverride, lookDark } from "./look";
import { onViewChange } from "@qiew/frame/views";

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
// Comments for the reader (<!-- @ai: … -->) become marks beside their block (notes.ts)
installNotes(md);
const empty = document.getElementById("empty")!;
const stageEl = document.getElementById("stage")!;
const deckEl = document.getElementById("deck")!;
const marks = document.getElementById("marks")!;

let current: Doc | null = null;
let deck: Deck | null = null;
let index = 0;
/** The text the slides were rendered from last (a comment card finds its block again from it). */
let rendered = "";
/** Theme and form of the slides: the presentation's, or what the viewer chose for it (look.ts). */
let look: Look = { form: "shoqe", colors: null };

const stage = createStage(stageEl, deckEl, () => {
  placeMarks(deckEl);
  showMarks();
  thumbs.update();
});
const thumbs = initThumbs(deckEl, document.getElementById("thumbs-btn") as HTMLButtonElement, (i) => go(i));
const diagrams = createDiagrams(deckEl, "shoqe", () => stage.fit(), () => lookDark(look));
const lookMenu = initLookMenu({
  shown: () => (current && deck ? { path: current.path, content: current.content, meta: deck.meta } : null),
  changed: () => {
    diagrams.reset();
    render(true);
  },
});

initNotes(deckEl);
// Commenting (with --annotate): what was written is shown at once, without waiting for the reload.
initAnnotate({
  deck: deckEl,
  stage: stageEl,
  shown: () => current,
  written: (content) => {
    if (!current) return;
    current = { ...current, content };
    render(true);
  },
  slide: () => index,
  go: (i) => go(i),
});

const fileName = (path: string) => path.split(/[\\/]/).pop()!.replace(/\.shoqe(\.md)?$|\.(md|markdown|mdown|mkd)$/i, "");

/** What the window says about the slide shown: hints the audience never sees (full screen). */
function showMarks() {
  const slide = deck?.slides[index];
  const notes = (slide?.invalid ?? []).map((u) => `ungültige Anweisung: ${u}`);
  if (index === 0) notes.unshift(...(deck?.meta.invalid ?? []).map((u) => `ungültige Angabe: ${u}`));
  if (stage.overflows(index)) notes.push("Folie läuft über");
  marks.hidden = !notes.length;
  marks.innerHTML = "";
  for (const n of notes) {
    const el = document.createElement("span");
    el.textContent = n;
    marks.append(el);
  }
}

function go(i: number) {
  if (!deck) return;
  index = Math.max(0, Math.min(deck.slides.length - 1, i));
  stage.show(index);
  thumbs.show(index);
  afterGo();
  const title = deck.slides[index].title;
  updateToolbar(current?.content ?? null, `${index + 1} / ${deck.slides.length}${title ? ` · ${title}` : ""}`);
  showMarks();
}

/** After a reload: the slide shown before, found again by its title, else by its number. */
function sameSlide(before: Deck | null, now: Deck): number {
  const title = before?.slides[index]?.title;
  if (!title) return index;
  const hits = now.slides.map((s, i) => (s.title === title ? i : -1)).filter((i) => i >= 0);
  return hits.length ? hits.reduce((a, b) => (Math.abs(b - index) < Math.abs(a - index) ? b : a)) : index;
}

function render(keep: boolean) {
  if (!current) return;
  const before = deck;
  const text = rendered;
  if (!keep) diagrams.reset();
  resetNotes();
  deck = buildDeck(md, current.content, fileName(current.path));
  look = effective(deck.meta, loadOverride(current.path));
  applyLook(deckEl, look);
  renderSlides(md, deck, deckEl);
  lookMenu.update();
  stage.setSize(deck.meta.size);
  empty.hidden = true;
  stageEl.hidden = false;
  go(keep ? sameSlide(before, deck) : 0);
  stage.fit();
  rendered = current.content;
  document.body.classList.toggle("annotate", current.annotate);
  document.body.classList.toggle("annotate-readonly", current.annotate && !current.writable);
  afterRender();
  restoreNotes((block) => relocateBlock(text, current!.content, block));

  // What comes later: images, diagrams, formulas and fonts change the room text needs.
  const doc = current;
  resolveImages(deckEl, doc.dir)
    .then(() => {
      deckEl.querySelectorAll("img").forEach((img) => {
        if (!img.complete) img.addEventListener("load", () => stage.fit(img.closest<HTMLElement>(".slide")!), { once: true });
      });
      stage.fit();
    })
    .catch((err) => console.error(err));
  void diagrams.draw();
  drawMath(deckEl).then((any) => any && stage.fit()).catch((err) => console.error(err));
  document.fonts.ready.then(() => stage.fit());
}

function showMessage(text: string, isError = false) {
  stageEl.hidden = true;
  thumbs.update(false);
  updateToolbar(null, "");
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
    deck = null;
    lookMenu.update();
    showMessage(`Datei konnte nicht gelesen werden:\n${err}`, true);
  }
}

/** Line `n` of the file (from 1): the slide it belongs to. */
function revealLine(n: number) {
  if (deck) go(slideAt(deck, n - 1));
}
onRevealRequest(revealLine);

/** A key is for a field or a comment card, not for the slides. */
function typingKey(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement;
  return typing() || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName);
}

const play = initPlay({
  shown: () => deck !== null,
  step: (by) => go(index + by),
  typing: () => typing() || (document.activeElement as HTMLElement | null)?.isContentEditable === true || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? ""),
});

/** The next or previous chapter slide (class `section`); the first or last slide if there is none. */
function chapter(by: 1 | -1): number {
  if (!deck) return index;
  for (let i = index + by; i >= 0 && i < deck.slides.length; i += by) if (deck.slides[i].kind === "section") return i;
  return by > 0 ? deck.slides.length - 1 : 0;
}

/** Digits typed for "go to slide n" (then Enter), as in Impress and PowerPoint. */
let digits = "";
let digitsTimer: number | undefined;
const DIGITS_MS = 3000;

document.addEventListener("keydown", (e) => {
  if (!deck || e.metaKey || typingKey(e)) return;
  if (matches(e, KEYS.nextSection) || matches(e, KEYS.prevSection)) {
    e.preventDefault();
    if (!play.unblack()) go(chapter(matches(e, KEYS.nextSection) ? 1 : -1));
    return;
  }
  if (e.ctrlKey || e.altKey) return;
  if (/^[0-9]$/.test(e.key)) {
    digits = (digits + e.key).slice(-4);
    clearTimeout(digitsTimer);
    digitsTimer = window.setTimeout(() => (digits = ""), DIGITS_MS);
    return;
  }
  const typed = digits;
  digits = "";
  const to: Record<string, number> = {
    ArrowRight: index + 1,
    PageDown: index + 1,
    " ": index + 1,
    Enter: typed ? Number(typed) - 1 : index + 1,
    ArrowLeft: index - 1,
    PageUp: index - 1,
    Backspace: index - 1,
    Home: 0,
    End: deck.slides.length - 1,
  };
  if (!(e.key in to) || (e.key === " " && e.shiftKey)) return;
  e.preventDefault();
  // On a black screen the key only brings the slide back.
  if (!play.unblack()) go(to[e.key]);
});

// Links: web links go to the browser; a relative link to a file opens it beside the presentation,
// a Markdown file in Marq at the heading it names (file.md#id), anything else in the program the
// desktop opens it with (backend: `open_link`).
deckEl.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a");
  if (!a) return;
  e.preventDefault();
  const href = a.getAttribute("href") ?? "";
  if (/^(https?:|mailto:)/i.test(href)) void openUrl(href);
  else if (!ABSOLUTE.test(href) && !href.startsWith("#")) {
    const hash = href.indexOf("#");
    const link = hash < 0 ? href : href.slice(0, hash);
    const anchor = hash < 0 ? null : href.slice(hash + 1);
    let decoded = link;
    try {
      decoded = decodeURI(link);
    } catch {
      // a lone % is part of the name
    }
    invoke("open_link", { link: decoded, anchor }).catch((err) => console.error(err));
  }
});

// Slides without a theme of their own follow the viewer's: their colours, which of them are dark
// (the text on a background colour), the pictures in the side panel and, light or dark, the diagrams.
onViewChange(() => {
  if (!deck || look.colors) return;
  applyLook(deckEl, look);
  markDark(deckEl);
  thumbs.update();
  lookMenu.update();
});

onDiagramThemeChange(() => {
  if (look.colors) return;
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
    // Our own comment, shown already
    if (payload.content === current.content && payload.annotate === current.annotate && payload.writable === current.writable) return;
    current = payload;
    render(true);
  }
});
listen<string>("open-file", ({ payload }) => open(payload));

// Hyphenation once the window shows and has painted (index.html starts without it, styles.css).
void openInitial(empty, open).then(() =>
  requestAnimationFrame(() =>
    setTimeout(() => {
      deckEl.classList.remove("no-hyphens");
      if (deck) stage.fit();
    }, 50),
  ),
);
