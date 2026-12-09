/*
 * The slides in the frame's side panel (Ctrl+Shift+O, KONZEPT.md 2): small pictures of all slides,
 * the one shown marked; a click shows that slide. The pictures are copies of the slides as they
 * are laid out (fitted, diagrams and images drawn), scaled down, so they look the same, only
 * smaller. They are made while the panel is open, again after each fitting (a reload, an image or
 * diagram that came later).
 */
import { createSidePanel } from "@qiew/frame/sidepanel";

/** What the panel needs beside a picture: its margins and the slide's number. */
const BESIDE = 52;
/** What belongs to the window, not to the slide: marks of comments, buttons, hints. */
const NOT_ON_SLIDE = ".notes, .note-card, .mermaid-open, .qa-plus";

export interface Thumbs {
  /** The slides changed (rendered, fitted, drawn): the pictures are made anew; `false`: no presentation. */
  update(available?: boolean): void;
  /** Slide `i` is shown. */
  show(i: number): void;
}

export function initThumbs(deck: HTMLElement, button: HTMLButtonElement, go: (i: number) => void): Thumbs {
  const panel = createSidePanel({ title: "Slides", button, storageKey: "shoqe.thumbs.pinned", widthKey: "shoqe.thumbs.width", className: "thumbs" });
  // The copies keep the look of the deck: its theme and the numbering of chapter slides.
  const list = document.createElement("div");
  list.className = "deck thumbs-list";
  panel.body.append(list);
  // The pictures follow the panel's width at once: only their scale changes (styles.css, --tw).
  const fitWidth = (w: number) => list.style.setProperty("--tw", String(Math.max(60, w - BESIDE)));
  fitWidth(panel.width());
  panel.onResize(fitWidth);

  let current = 0;
  let pending = 0;
  let entries: HTMLElement[] = [];

  function build() {
    pending = 0;
    list.textContent = "";
    entries = [];
    if (!panel.isOpen()) return;
    list.dataset.theme = deck.dataset.theme ?? "";
    list.dataset.sxTheme = deck.dataset.sxTheme ?? "";
    const width = parseFloat(deck.style.width) || 1280;
    const height = parseFloat(deck.style.height) || 720;
    list.style.setProperty("--dw", String(width));
    list.style.setProperty("--dh", String(height));
    deck.querySelectorAll<HTMLElement>(":scope > .slide").forEach((slide, i) => {
      const entry = document.createElement("button");
      entry.type = "button";
      entry.className = "thumb";
      entry.title = slide.querySelector("h1, h2, h3")?.textContent?.trim() || `Slide ${i + 1}`;
      entry.innerHTML = `<span class="thumb-no">${i + 1}</span><span class="thumb-frame"><span class="thumb-room"></span></span>`;
      const room = entry.querySelector<HTMLElement>(".thumb-room")!;
      const copy = slide.cloneNode(true) as HTMLElement;
      copy.classList.remove("current");
      copy.querySelectorAll(NOT_ON_SLIDE).forEach((el) => el.remove());
      copy.setAttribute("aria-hidden", "true");
      room.append(copy);
      // The keys stay with the slides: a click does not take the focus
      entry.addEventListener("mousedown", (e) => e.preventDefault());
      entry.addEventListener("click", () => {
        go(i);
        panel.picked();
      });
      list.append(entry);
      entries.push(entry);
    });
    show(current);
  }

  function show(i: number) {
    current = i;
    if (entries.length) panel.markCurrent(entries, entries[i] ?? null);
  }

  panel.onToggle((open) => (open ? build() : (list.textContent = "")));

  return {
    update(available = true) {
      panel.setAvailable(available && deck.querySelector(":scope > .slide") !== null);
      // Several fittings come close together (images, diagrams, fonts): once after them.
      if (panel.isOpen() && !pending) pending = window.setTimeout(build, 120);
    },
    show,
  };
}
