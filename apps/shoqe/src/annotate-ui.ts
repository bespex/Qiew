/*
 * Commenting on the slides (only with --annotate; KONZEPT.md, "Kommentieren im Einzelnen"), the
 * same as in Marq (apps/marq/src/annotate-ui.ts):
 *
 * - the margin button: pointing at a block of the slide shows a "+" in the slide's left margin; a
 *   click opens the input (on a block with comments: changing its last open one, else its last one),
 * - the input card below the block (above it near the bottom of the stage): a chip per comment
 *   type, a field for the text; Ctrl+Enter saves, Esc cancels,
 * - "+" over a block or its marks: the same, the cursor at the end,
 * - Ctrl+Alt+M: a new comment on the block under the pointer, else on the first block of the slide,
 * - F8 / Shift+F8: the next / previous comment, across the slides, its card open (also without
 *   --annotate); the same from the bar at the foot (frame projectbar.ts), which counts them.
 *
 * The marks and their card are the frame's (md-annotate/notes.ts) and sit in the slide, scaled with
 * it. Button and input card are not scaled: they live on a layer of their own over the stage, so they
 * keep their size at any window and survive a live reload; the card then finds its block again.
 */
import {
  COMMENT_TYPES,
  COMMENT_TYPE_INFO,
  annotatableBlocks,
  atOf,
  readComments,
  relocateBlock,
  sameAt,
  type At,
  type Comment,
  type BlockRef,
  type CommentType,
} from "@qiew/frame/md-annotate/annotate";
import { commentToChange, inputCard, marginButton, type Caret } from "@qiew/frame/annotate";
import { colour, editOpenNote, openNotes, resetNotes, setNoteActions, targetOf } from "@qiew/frame/md-annotate/notes";
import { addComment, changeComment, removeComment, tickComment } from "@qiew/frame/md-annotate/write";
import { setComments, type Comments } from "@qiew/frame/projectbar";

/** What the app tells about the presentation shown. */
export interface Shown {
  path: string;
  content: string;
  annotate: boolean;
  writable: boolean;
}

/** What commenting needs from the app. */
export interface Host {
  deck: HTMLElement;
  stage: HTMLElement;
  shown(): Shown | null;
  /** Takes the text just written: renders it at once (the live reload that follows is ignored). */
  written(content: string): void;
  /** The slide shown, and going to another one. */
  slide(): number;
  go(i: number): void;
}

type Block = { ref: BlockRef; el: HTMLElement };

let host: Host;

const layer = document.createElement("div");
layer.className = "annotate-layer";

/** The blocks that can take a comment, for the text rendered last. */
let blocks: BlockRef[] = [];
let blocksOf = "";

function blocksNow(): BlockRef[] {
  const doc = host.shown();
  if (!doc) return [];
  if (blocksOf !== doc.content) {
    blocks = annotatableBlocks(doc.content);
    blocksOf = doc.content;
  }
  return blocks;
}

const allowed = (): "yes" | "no" | "read-only" => {
  const doc = host.shown();
  return !doc?.annotate ? "no" : doc.writable ? "yes" : "read-only";
};

const currentSlide = () => host.deck.querySelector<HTMLElement>(":scope > .slide.current");

// ---- Blocks on the slide ----------------------------------------------------------------------

/** What markdown-it opens with, by the element it renders; code may be either kind. */
const TYPES: Record<string, string[]> = {
  P: ["paragraph_open"],
  H1: ["heading_open"],
  H2: ["heading_open"],
  H3: ["heading_open"],
  H4: ["heading_open"],
  H5: ["heading_open"],
  H6: ["heading_open"],
  TABLE: ["table_open"],
  PRE: ["fence", "code_block"],
  CODE: ["fence", "code_block"],
  DIV: ["fence"], // a Mermaid diagram
  UL: ["bullet_list_open"],
  OL: ["ordered_list_open"],
  LI: ["list_item_open"],
  BLOCKQUOTE: ["blockquote_open"],
};

/** The block an element of the slide shows, and the element to place things at. */
function blockOf(el: Element | null): Block | null {
  const slide = el?.closest(".slide");
  if (!slide) return null;
  for (let e = el?.closest<HTMLElement>("[data-line]"); e && slide.contains(e) && e !== slide; e = e.parentElement?.closest<HTMLElement>("[data-line]")) {
    if (e.closest(".notes, .note-card, .bar")) return null;
    const types = TYPES[e.tagName];
    if (!types) continue;
    const line = Number(e.dataset.line) - 1;
    const ref = blocksNow().find((b) => b.line === line && types.includes(b.type));
    if (ref) return { ref, el: e.tagName === "CODE" ? (e.closest("pre") ?? e) : e };
  }
  return null;
}

/** The item of a list nearest to a height of the window (the list's padding belongs to no item). */
function itemAt(list: HTMLElement, y: number): HTMLElement | null {
  let best: HTMLElement | null = null;
  let dist = Infinity;
  for (const li of list.children) {
    if (li.tagName !== "LI") continue;
    const r = li.getBoundingClientRect();
    const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    if (d < dist) [best, dist] = [li as HTMLElement, d];
  }
  return best;
}

/** The element that shows `ref` now. */
function elementOf(ref: BlockRef): HTMLElement | null {
  for (const e of host.deck.querySelectorAll<HTMLElement>(`[data-line="${ref.line + 1}"]`)) {
    const b = blockOf(e);
    if (b && b.ref.type === ref.type && b.ref.line === ref.line) return b.el;
  }
  return null;
}

/** The marks of the comments a block already has. */
function marksOf(el: HTMLElement): HTMLElement | null {
  const before = el.previousElementSibling;
  if (before?.classList.contains("notes")) return before as HTMLElement;
  const first = el.tagName === "LI" ? el.firstElementChild : null;
  return first?.classList.contains("notes") ? (first as HTMLElement) : null;
}

/** Where an element is on the layer (the stage's pixels, not the slide's). */
function box(el: Element) {
  const r = el.getBoundingClientRect();
  const s = host.stage.getBoundingClientRect();
  return { top: r.top - s.top, bottom: r.bottom - s.top, left: r.left - s.left, right: r.right - s.left, width: r.width };
}

/**
 * Where a block of a slide begins on the left, in window pixels: a list item with its bullet (the
 * list's edge), centred text where it starts, a lone picture where it stands.
 */
function leftOf(el: HTMLElement): number {
  if (el.tagName === "LI") return el.parentElement!.getBoundingClientRect().left;
  const picture = el.classList.contains("picture") ? el.querySelector("img") : null;
  if (picture) return picture.getBoundingClientRect().left;
  if (getComputedStyle(el).textAlign !== "center") return el.getBoundingClientRect().left;
  const text = document.createRange();
  text.selectNodeContents(el);
  const lefts = [...text.getClientRects()].filter((r) => r.width).map((r) => r.left);
  return lefts.length ? Math.min(...lefts) : el.getBoundingClientRect().left;
}

/** The slide's text column on the layer, and its left edge (the gutter for the button). */
function column(el: HTMLElement) {
  const slide = el.closest<HTMLElement>(".slide") ?? currentSlide();
  const body = el.closest<HTMLElement>(".col") ?? slide?.querySelector<HTMLElement>(".slide-body");
  const s = slide ? box(slide) : { left: 0, width: host.stage.clientWidth };
  const b = body ? box(body) : s;
  return { left: b.left, width: b.width, gutter: s.left };
}

// ---- The margin button ------------------------------------------------------------------------

const plus = marginButton({
  layer,
  title: "Add a comment",
  onClick: () => plusFor && plusAction(plusFor, "start"),
});

/** The comments a block has, from its marks (notes.ts). */
function notesOf(el: HTMLElement): { type: CommentType; status: string | null; text: string; line: number }[] {
  const marks = marksOf(el);
  return marks ? JSON.parse(marks.dataset.notes ?? "[]") : [];
}

/** "+" (key or button): a block without comments gets a new one; on one with comments the last open one is changed, else the last one. */
function plusAction(b: Block, caret: Caret) {
  const n = commentToChange(notesOf(b.el));
  if (n) openInput({ block: b.ref, anchor: b.el, line: n.line, type: n.type, text: n.text, caret });
  else openInput({ block: b.ref, anchor: b.el });
}

/** A thin line beside the block the "+" belongs to. */
const bar = document.createElement("div");
bar.className = "margin-bar";
bar.hidden = true;
let plusFor: Block | null = null;
/** The block last pointed at, for Ctrl+Alt+M. */
let pointed: Block | null = null;
let hideTimer: number | undefined;

function showPlus(b: Block) {
  clearTimeout(hideTimer);
  plusFor = b;
  const marks = marksOf(b.el);
  const c = column(b.el);
  const left = leftOf(b.el) - host.stage.getBoundingClientRect().left;
  const top = marks ? box(marks).bottom + 2 : box(b.el).top;
  plus.show(b.el, { top, left: marks ? box(marks).left : Math.max(c.gutter + 2, left - 22) });
  const title = marks ? "Change the comment" : "Add a comment";
  plus.el.title = marks ? `${title} (+) – a further one: Ctrl+Alt+M` : `${title} (+, Ctrl+Alt+M)`;
  plus.el.setAttribute("aria-label", title);
  const r = box(b.el);
  bar.style.top = `${r.top}px`;
  bar.style.height = `${r.bottom - r.top}px`;
  bar.style.left = `${left - 4}px`;
  bar.hidden = false;
}

function hidePlus(later = false) {
  clearTimeout(hideTimer);
  if (later) hideTimer = window.setTimeout(() => hidePlus(), 300);
  else {
    plus.hide();
    bar.hidden = true;
    plusFor = null;
  }
}

// ---- The input card ---------------------------------------------------------------------------

let lastType: CommentType = "ai";

interface Input {
  el: HTMLElement;
  /** The text and block it was opened for; the change is made from these (write.ts finds them again). */
  seen: string;
  block: BlockRef | null;
  /** Changing a comment: which one in `seen`. */
  line: At | null;
  anchor: HTMLElement;
}
let input: Input | null = null;

function closeInput() {
  input?.el.remove();
  input = null;
}

/** Below the block; above it where the stage ends too soon. */
function placeInput() {
  if (!input) return;
  const c = column(input.anchor);
  const b = box(input.anchor);
  const width = Math.min(Math.max(c.width, 360), 560, host.stage.clientWidth - 16);
  input.el.style.width = `${width}px`;
  input.el.style.left = `${Math.max(8, Math.min(c.left, host.stage.clientWidth - width - 8))}px`;
  const h = input.el.offsetHeight;
  const below = b.bottom + 6;
  const top = below + h <= host.stage.clientHeight - 8 ? below : Math.max(8, b.top - h - 6);
  input.el.style.top = `${top}px`;
}

function openInput(opts: { block: BlockRef | null; anchor: HTMLElement; line?: At; type?: CommentType; text?: string; caret?: Caret }) {
  const doc = host.shown();
  if (!doc || allowed() !== "yes") return;
  closeInput();
  hidePlus();
  resetNotes();
  const editing = opts.line !== undefined;
  let me: Input;
  const card = inputCard({
    title: editing ? "Change comment" : "New comment",
    text: opts.text,
    placeholder: `${editing ? "Change the comment" : "A comment"} …`,
    hint: "Ctrl+Enter saves, Esc cancels",
    submit: "Save",
    // A comment keeps its type when changed: only that chip is offered then
    chips: COMMENT_TYPES.map((t) => ({ id: t, label: `@${t}`, colour: colour(t), title: COMMENT_TYPE_INFO[t].title })),
    chip: opts.type ?? lastType,
    lockChip: editing,
    onCancel: () => closeInput(),
    onRemove: editing
      ? async () => {
          const now = host.shown();
          if (!now) return;
          const content = await removeComment(now.path, me.seen, me.line!);
          if (input === me) closeInput();
          host.written(content);
        }
      : undefined,
    onSubmit: async (text, chip) => {
      const now = host.shown();
      if (!now) return;
      const type = (chip ?? lastType) as CommentType;
      const content =
        me.line !== null ? await changeComment(now.path, me.seen, me.line, text) : await addComment(now.path, me.seen, me.block!, type, text);
      if (me.line === null) lastType = type;
      if (input === me) closeInput();
      host.written(content);
    },
  });
  card.el.classList.add("input-card");
  me = { el: card.el, seen: doc.content, block: opts.block, line: opts.line ?? null, anchor: opts.anchor };
  input = me;
  layer.appendChild(card.el);
  placeInput();
  card.focus(opts.caret);
}

/** After the slides were rendered anew: the card stays and finds its block again. */
function followInput() {
  if (!input) return;
  const doc = host.shown();
  if (!doc || allowed() !== "yes") return closeInput();
  if (input.block) {
    const now = relocateBlock(input.seen, doc.content, input.block);
    const el = now && elementOf(now);
    if (el) input.anchor = el;
  }
  if (!input.anchor.isConnected) {
    // The block is gone or not to be found for sure: keep the text, saving will say why it cannot.
    input.anchor = currentSlide() ?? host.deck;
  }
  placeInput();
}

// ---- Keys -------------------------------------------------------------------------------------

/** The first block of the slide shown that can take a comment. */
function firstOnSlide(): Block | null {
  for (const e of currentSlide()?.querySelectorAll<HTMLElement>(".slide-body [data-line]") ?? []) {
    const b = blockOf(e);
    if (b) return b;
  }
  return null;
}

/** The group of marks opened by F8 last. */
let jumped: HTMLElement | null = null;

/** The comments of the text rendered last, for the bar at the foot. */
let listed: Comment[] = [];
let listedOf: string | null = null;

function commentsNow(): Comment[] {
  const doc = host.shown();
  if (!doc) return [];
  if (listedOf !== doc.content) {
    listed = readComments(doc.content);
    listedOf = doc.content;
  }
  return listed;
}

/** Ctrl+Alt+M: a new comment on the block pointed at, else the first of the slide. */
function writeHere() {
  const b = (pointed?.el.isConnected && pointed.el.closest(".slide.current") && pointed) || firstOnSlide();
  if (b) openInput({ block: b.ref, anchor: b.el });
}

/** What the bar at the foot shows of the comments. */
const barComments: Comments = {
  all: () => commentsNow().map((c) => ({ open: !c.status, ai: c.type === "ai", text: c.text, line: c.line + 1 })),
  jump: (back) => (playing() ? null : jump(back)),
  inDocument: true,
};

/** The next (or previous) group of marks, across the slides; the slide is shown, the card opened. */
function jump(back: boolean): number | null {
  const groups = [...host.deck.querySelectorAll<HTMLElement>(".slide .notes")];
  if (!groups.length) return null;
  const slideOf = (g: HTMLElement) => Number(g.closest<HTMLElement>(".slide")!.dataset.index);
  const here = host.slide();
  const at = jumped?.isConnected && slideOf(jumped) === here ? groups.indexOf(jumped) : -1;
  let next: HTMLElement | undefined;
  if (at >= 0) next = groups[(at + (back ? -1 : 1) + groups.length) % groups.length];
  else if (back) next = [...groups].reverse().find((g) => slideOf(g) < here) ?? groups[groups.length - 1];
  else next = groups.find((g) => slideOf(g) >= here) ?? groups[0];
  host.go(slideOf(next));
  jumped = next;
  openNotes(next);
  const first = (JSON.parse(next.dataset.notes ?? "[]") as { line: number; nth?: number }[])[0];
  const i = first ? commentsNow().findIndex((c) => sameAt(atOf(c), atOf(first))) : -1;
  return i >= 0 ? i : null;
}

/** In full screen (play.ts): comments are neither shown nor written. */
const playing = () => document.body.classList.contains("playing");

// ---- Wiring -----------------------------------------------------------------------------------

export function initAnnotate(h: Host) {
  host = h;
  host.stage.appendChild(layer);
  layer.prepend(bar);
  setComments(barComments);

  host.deck.addEventListener("mousemove", (e) => {
    if (allowed() !== "yes" || playing()) return;
    const t = e.target as Element;
    if (t.closest(".notes, .note-card")) return hidePlus(); // the marks have their own card
    // In a list's own padding (where the bullets or numbers stand) the pointer is on the list, not
    // on an item: take the item at that height, since a single item is what one comments on
    const b = blockOf(t instanceof HTMLElement && (t.tagName === "UL" || t.tagName === "OL") ? (itemAt(t, e.clientY) ?? t) : t);
    if (b) {
      pointed = b;
      showPlus(b);
    } else if (t.closest(".slide") && plusFor) {
      // The slide's margin: keep the button for the way to it
      clearTimeout(hideTimer);
    } else hidePlus(true);
  });
  host.deck.addEventListener("mouseleave", (e) => {
    if (e.relatedTarget !== plus.el) hidePlus(true);
  });
  plus.el.addEventListener("mouseenter", () => clearTimeout(hideTimer));
  plus.el.addEventListener("mouseleave", (e) => {
    if (!host.deck.contains(e.relatedTarget as Node)) hidePlus(true);
  });

  setNoteActions({
    allowed,
    tick: async (line, done) => {
      const d = host.shown();
      if (d) host.written(await tickComment(d.path, d.content, line, done));
    },
    remove: async (line) => {
      const d = host.shown();
      if (d) host.written(await removeComment(d.path, d.content, line));
    },
    edit: (group, line, type, text, caret) => {
      const target = targetOf(group);
      const anchor = (target && elementOf(target)) || group;
      openInput({ block: target, anchor, line, type, text, caret });
    },
    add: (group) => {
      const target = targetOf(group);
      const el = target && elementOf(target);
      if (target && el) openInput({ block: target, anchor: el });
    },
  });

  document.addEventListener("keydown", (e) => {
    if (playing()) return; // the audience sees no comments (play.ts)
    const field = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
    if (e.key === "+" && !e.ctrlKey && !e.altKey && !e.metaKey && !field && allowed() === "yes") {
      // "+" over a block: like the button, but with the cursor at the end; over marks or a card: its comment
      if (plusFor?.el.isConnected) plusAction(plusFor, "end");
      else if (!editOpenNote()) return;
      e.preventDefault();
      e.stopPropagation();
      // The key is still going down: take the focus once more after it, so the cursor stays in the field
      setTimeout(() => input?.el.querySelector("textarea")?.focus(), 0);
    } else if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "m" && allowed() === "yes") {
      e.preventDefault();
      writeHere();
    }
  });
  new ResizeObserver(() => {
    hidePlus();
    placeInput();
  }).observe(host.stage);
}

/**
 * The marks of comments stand directly left of their block, also in a column: an absolute element in a
 * flex box would not sit where it stands in the text, so each group is placed by measuring its block.
 * Again after every fitting, since the font size changes the places. (Marks in table cells stay there.)
 */
export function placeMarks(deck: HTMLElement) {
  for (const g of deck.querySelectorAll<HTMLElement>(".slide .notes:not(.in-row, .in-column)")) {
    const slide = g.closest<HTMLElement>(".slide")!;
    // First in a list item: the item's marks; else those of the block that follows
    const li = g.parentElement!.tagName === "LI" && !g.previousElementSibling ? g.parentElement : null;
    const block = li ?? (g.nextElementSibling as HTMLElement | null);
    if (!block) continue; // without block: where the stylesheet puts it
    const page = slide.getBoundingClientRect();
    const scale = slide.offsetWidth ? page.width / slide.offsetWidth : 1;
    g.style.left = `${Math.max(2, (leftOf(block) - page.left) / scale - g.offsetWidth - 2)}px`;
    g.style.top = `${(block.getBoundingClientRect().top - page.top) / scale}px`;
  }
}

/** Whether the input card is open (the slide keys leave it alone then). */
export const typing = () => input !== null;

/** After every rendering: the slides have new elements. */
export function afterRender() {
  hidePlus();
  pointed = null;
  followInput();
}

/** After going to another slide: what belonged to the slide before goes. */
export function afterGo() {
  hidePlus();
  if (input && !input.anchor.closest(".slide.current")) closeInput();
}
