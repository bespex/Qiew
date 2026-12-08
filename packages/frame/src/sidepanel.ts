/**
 * A side panel at the right edge, below the toolbar: Marq's outline, Shoqe's slides. The app fills
 * it (`body`) and says when there is something to show (`setAvailable`); the panel does the rest
 * the same way in every app:
 *
 * - opened and closed by the app's toolbar button, by Ctrl+Shift+O (`KEYS.toggleNav`) and by its
 *   own close button;
 * - floating over the page (closes on Esc and on a click beside it) or pinned (the page makes room,
 *   `--side-pad`; it stays open). A pinned panel is open at the next start as it was left;
 * - the current entry is marked (`markCurrent`);
 * - its width is dragged at its left edge (between 180 px and half the window; a double click
 *   gives the default back) and kept between starts.
 *
 * Styles: `sidepanel.css`. The page makes room by itself (body padding); an app whose content is
 * placed otherwise (Shoqe's fixed stage) uses `--side-pad`.
 */
import { KEYS, matches, withKey } from "./keys";

export interface SidePanelOptions {
  /** Shown at the top of the panel and read out ("Outline"). */
  title: string;
  /** The toolbar button that opens and closes it. */
  button: HTMLButtonElement;
  /** Where the pinned state is kept between starts ("marq.outline.pinned"). */
  storageKey: string;
  /** A class of the panel for the app's own styles ("outline"). */
  className?: string;
  /** Where its width is kept between starts ("marq.outline.width"). */
  widthKey: string;
}

export interface SidePanel {
  /** What the app fills: it scrolls by itself. */
  readonly body: HTMLElement;
  isOpen(): boolean;
  isPinned(): boolean;
  setOpen(open: boolean): void;
  /**
   * Whether there is anything to show (a document with headings, a presentation). Without, the
   * button is off and the panel closed; with, a pinned panel opens as it was left.
   */
  setAvailable(available: boolean): void;
  /** After an entry was chosen: a floating panel in a narrow window gets out of the way. */
  picked(): void;
  /** Marks `current` among `entries` (the others not) and scrolls it into the panel's view. */
  markCurrent(entries: readonly Element[], current: Element | null): void;
  /** `cb` runs when the panel opens or closes. */
  onToggle(cb: (open: boolean) => void): void;
  /** The panel's width in pixels. */
  width(): number;
  /** `cb` runs when the width changes (while it is dragged, once per frame). */
  onResize(cb: (width: number) => void): void;
}

const NARROW = "(max-width: 800px)";
const DEFAULT_WIDTH = 260;
const MIN_WIDTH = 180;
/** At most this part of the window. */
const MAX_PART = 0.5;

function icon(path: string) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" /></svg>`;
}

export function createSidePanel(opts: SidePanelOptions): SidePanel {
  const { title, button, storageKey } = opts;
  const nav = document.createElement("nav");
  nav.className = `sidepanel${opts.className ? ` ${opts.className}` : ""}`;
  nav.setAttribute("aria-label", title);
  nav.innerHTML =
    `<div class="sidepanel-head"><span></span><span class="sidepanel-actions">` +
    `<button class="tb-btn small sidepanel-pin" aria-pressed="false">${icon("M9 4h6l-1 6 3 3H7l3-3-1-6ZM12 13v7")}</button>` +
    `<button class="tb-btn small sidepanel-close">${icon("M7 7l10 10M17 7 7 17")}</button>` +
    `</span></div><div class="sidepanel-body"></div><div class="sidepanel-resize" title="Drag to resize, double-click for the default width"></div>`;
  nav.querySelector(".sidepanel-head > span")!.textContent = title;
  const pin = nav.querySelector<HTMLButtonElement>(".sidepanel-pin")!;
  const close = nav.querySelector<HTMLButtonElement>(".sidepanel-close")!;
  pin.setAttribute("aria-label", `Pin ${title.toLowerCase()}`);
  close.setAttribute("aria-label", `Close ${title.toLowerCase()}`);
  close.title = `Close ${title.toLowerCase()}`;
  const body = nav.querySelector<HTMLElement>(".sidepanel-body")!;
  document.body.append(nav);

  button.title = withKey(title, "toggleNav");
  button.setAttribute("aria-expanded", "false");

  const listeners: ((open: boolean) => void)[] = [];
  const resizeListeners: ((width: number) => void)[] = [];

  // The width: --side-w on the root, so the page can make room by it (sidepanel.css).
  const stored = Number(localStorage.getItem(opts.widthKey)) || DEFAULT_WIDTH;
  let wanted = stored;
  let width = 0;
  const clamp = (w: number) => Math.round(Math.max(MIN_WIDTH, Math.min(w, window.innerWidth * MAX_PART)));
  function applyWidth() {
    const w = clamp(wanted);
    if (w === width) return;
    width = w;
    document.documentElement.style.setProperty("--side-w", `${w}px`);
    for (const cb of resizeListeners) cb(w);
  }
  applyWidth();
  window.addEventListener("resize", applyWidth);

  const grip = nav.querySelector<HTMLElement>(".sidepanel-resize")!;
  let frame = 0;
  grip.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    document.body.classList.add("side-resizing");
  });
  grip.addEventListener("pointermove", (e) => {
    if (!grip.hasPointerCapture(e.pointerId)) return;
    wanted = window.innerWidth - e.clientX;
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        applyWidth();
      });
  });
  const endDrag = () => {
    if (!document.body.classList.contains("side-resizing")) return;
    document.body.classList.remove("side-resizing");
    wanted = clamp(wanted);
    localStorage.setItem(opts.widthKey, String(wanted));
  };
  grip.addEventListener("pointerup", endDrag);
  grip.addEventListener("lostpointercapture", endDrag);
  grip.addEventListener("dblclick", () => {
    wanted = DEFAULT_WIDTH;
    localStorage.removeItem(opts.widthKey);
    applyWidth();
  });
  let available = false;
  const isOpen = () => document.body.classList.contains("side-open");
  const isPinned = () => document.body.classList.contains("side-pinned");

  /** Shows the state; `open` is what was asked, shown only with something to show. */
  function show(open: boolean) {
    const was = isOpen();
    document.body.classList.toggle("side-open", open && available);
    button.setAttribute("aria-expanded", String(isOpen()));
    if (isOpen() !== was) for (const cb of listeners) cb(isOpen());
  }

  function setOpen(open: boolean) {
    show(open);
    // A pinned panel is open at the next start as it was left, a floating one is not.
    if (isPinned()) localStorage.setItem(storageKey, open ? "open" : "closed");
  }

  function setPinned(pinned: boolean) {
    document.body.classList.toggle("side-pinned", pinned);
    pin.setAttribute("aria-pressed", String(pinned));
    pin.title = pinned ? "Unpin (panel floats over the page)" : "Pin (panel makes room beside the page)";
    if (pinned) localStorage.setItem(storageKey, isOpen() ? "open" : "closed");
    else localStorage.removeItem(storageKey);
  }

  button.addEventListener("click", () => setOpen(!isOpen()));
  close.addEventListener("click", () => setOpen(false));
  pin.addEventListener("click", () => setPinned(!isPinned()));
  setPinned(localStorage.getItem(storageKey) !== null);

  // A floating panel closes when the page is clicked or on Escape.
  document.addEventListener("mousedown", (e) => {
    const t = e.target as Element;
    if (isOpen() && !isPinned() && !nav.contains(t) && !button.contains(t)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    const searching = document.getElementById("search")?.hidden === false;
    if (e.key === "Escape" && !e.defaultPrevented && isOpen() && !isPinned() && !searching) {
      e.preventDefault();
      setOpen(false);
    } else if (matches(e, KEYS.toggleNav)) {
      e.preventDefault();
      if (available) setOpen(!isOpen());
    }
  });

  return {
    body,
    isOpen,
    isPinned,
    setOpen,
    setAvailable(a) {
      available = a;
      button.disabled = !a;
      show(a && (isOpen() || (isPinned() && localStorage.getItem(storageKey) === "open")));
    },
    picked() {
      if (!isPinned() && matchMedia(NARROW).matches) setOpen(false);
    },
    markCurrent(entries, current) {
      for (const el of entries) {
        el.classList.toggle("active", el === current);
        if (el === current) el.setAttribute("aria-current", "location");
        else el.removeAttribute("aria-current");
      }
      current?.scrollIntoView({ block: "nearest" });
    },
    onToggle(cb) {
      listeners.push(cb);
    },
    width: () => width,
    onResize(cb) {
      resizeListeners.push(cb);
    },
  };
}
