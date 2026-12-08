/**
 * Outline: the headings of the document as a table of contents in the frame's side panel.
 * A click jumps to the section; the section being read is marked while scrolling.
 */
import { docScrollTop, onDocScroll } from "@qiew/frame/scroll";
import { createSidePanel, type SidePanel } from "@qiew/frame/sidepanel";

const $ = (id: string) => document.getElementById(id)!;

let panel: SidePanel;
let heads: { el: HTMLElement; link: HTMLAnchorElement }[] = [];
let active = -1;
/** A clicked entry stays marked until the reader scrolls on their own: near the end of the
 document a heading cannot always reach the top. */
let chosen = -1;

/** The last heading that has reached the top edge, below the toolbar. */
function markActive() {
  if (!panel.isOpen() || !heads.length) return;
  // Headings are put 52px from the top when jumped to (scroll-margin-top), so allow for that.
  const top = $("toolbar").getBoundingClientRect().bottom + 16;
  let idx = 0;
  heads.forEach((h, i) => {
    if (h.el.getBoundingClientRect().top <= top) idx = i;
  });
  const atEnd = Math.ceil(window.innerHeight + docScrollTop()) >= document.documentElement.scrollHeight - 1;
  if (atEnd && docScrollTop() > 0) idx = heads.length - 1;
  if (chosen >= 0) idx = chosen;
  if (idx === active) return;
  active = idx;
  panel.markCurrent(
    heads.map((h) => h.link),
    heads[idx].link,
  );
}

/** Called after each render (and with `null` when no document is open). */
export function updateOutline(rendered: HTMLElement | null) {
  const list = panel.body;
  list.textContent = "";
  heads = [];
  active = -1;
  chosen = -1;
  const els = rendered ? [...rendered.querySelectorAll<HTMLElement>("h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]")] : [];
  const min = Math.min(...els.map((e) => Number(e.tagName[1])));
  for (const el of els) {
    const a = document.createElement("a");
    a.href = `#${el.id}`;
    a.textContent = el.textContent ?? "";
    a.title = a.textContent;
    a.style.paddingLeft = `${12 + (Number(el.tagName[1]) - min) * 14}px`;
    a.addEventListener("click", (e) => {
      e.preventDefault();
      chosen = heads.findIndex((h) => h.el === el);
      el.scrollIntoView();
      markActive();
      panel.picked();
    });
    list.append(a);
    heads.push({ el, link: a });
  }
  panel.setAvailable(heads.length > 0);
  markActive();
}

export function initOutline() {
  // Pinned or not, kept under Marq's old key
  panel = createSidePanel({ title: "Outline", button: $("outline-btn") as HTMLButtonElement, storageKey: "marq.outline.pinned", widthKey: "marq.outline.width", className: "outline" });
  panel.onToggle(() => {
    active = -1;
    markActive();
  });
  onDocScroll(markActive);
  // The reader takes over: wheel, touch, keys, or the scroll bar.
  const release = () => {
    chosen = -1;
  };
  for (const ev of ["wheel", "touchmove"]) window.addEventListener(ev, release, { passive: true });
  document.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) release();
  });
  document.addEventListener("mousedown", (e) => {
    if (e.target === document.documentElement) release();
  });
  window.addEventListener("resize", markActive);
}
