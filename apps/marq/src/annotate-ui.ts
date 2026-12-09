/*
 * Commenting in the page (only with --annotate, docs/BEDIENKONZEPT.md):
 *
 * - the margin button: pointing at a block shows a "+" in the left margin; a click opens the input
 *   (on a block that has comments: changing its last open one, else its last one); a click on the
 *   marks or on a note's text does the same (notes.ts),
 * - the input card: below the block, a chip per comment type (the last one chosen is preset), a
 *   field for the text; Ctrl+Enter saves, Esc cancels,
 * - "+" over a block, its marks or their card: the same, but a comment opened for changing has the
 *   cursor at its end (after a click: at its start),
 * - Ctrl+Alt+M: a new comment on the block under the pointer (else the first one in view), also
 *   where there are comments already,
 * - F8 / Shift+F8: the next / previous comment, its card open (also without --annotate); the same
 *   from the bar at the foot (frame projectbar.ts), which counts them and offers writing one.
 *
 * Button and card live outside the page, on a layer of their own: a live reload (the AI changing
 * the file while one types) renders the page anew but keeps what was typed; the card then finds
 * its block again.
 *
 * Margin button and input card are the frame's (@qiew/frame/annotate), the same as in Dirq; here is
 * only where they go and what saving does.
 */
import {
  COMMENT_TYPES,
  COMMENT_TYPE_INFO,
  annotatableBlocks,
  readComments,
  relocateBlock,
  type Comment,
  type BlockRef,
  type CommentType,
} from "@qiew/frame/md-annotate/annotate";
import { commentToChange, inputCard, marginButton, type Caret } from "@qiew/frame/annotate";
import { colour, editOpenNote, openNotes, resetNotes, setNoteActions, targetOf } from "@qiew/frame/md-annotate/notes";
import { addComment, changeComment, removeComment, tickComment } from "@qiew/frame/md-annotate/write";
import { setComments, type Comments } from "@qiew/frame/projectbar";

/** What the page tells about the document shown. */
export interface Shown {
  path: string;
  content: string;
  annotate: boolean;
  writable: boolean;
}

let article: HTMLElement;
let shown: () => Shown | null;
/** Takes the text just written: renders it at once (and the live reload that follows is ignored). */
let written: (content: string) => void;

const layer = document.createElement("div");
layer.className = "annotate-layer";

/** The blocks that can take a comment, for the text rendered last. */
let blocks: BlockRef[] = [];
let blocksOf = "";

function blocksNow(): BlockRef[] {
  const doc = shown();
  if (!doc) return [];
  if (blocksOf !== doc.content) {
    blocks = annotatableBlocks(doc.content);
    blocksOf = doc.content;
  }
  return blocks;
}

const allowed = (): "yes" | "no" | "read-only" => {
  const doc = shown();
  return !doc?.annotate ? "no" : doc.writable ? "yes" : "read-only";
};

// ---- Blocks in the page -----------------------------------------------------------------------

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
  HR: ["hr"],
  UL: ["bullet_list_open"],
  OL: ["ordered_list_open"],
  LI: ["list_item_open"],
  BLOCKQUOTE: ["blockquote_open"],
};

/** The block an element of the page shows, and the element to place things at. */
function blockOf(el: Element | null): { ref: BlockRef; el: HTMLElement } | null {
  for (let e = el?.closest<HTMLElement>("[data-line]"); e && article.contains(e); e = e.parentElement?.closest<HTMLElement>("[data-line]")) {
    if (e.closest(".notes, .note-card")) return null;
    const types = TYPES[e.tagName];
    if (!types) continue;
    const line = Number(e.dataset.line) - 1;
    const ref = blocksNow().find((b) => b.line === line && types.includes(b.type));
    if (ref) return { ref, el: e.tagName === "CODE" ? (e.closest("pre") ?? e) : e };
  }
  return null;
}

/** The item of a list nearest to a height of the window (the list's padding and the gaps belong to no item). */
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
  for (const e of article.querySelectorAll<HTMLElement>(`[data-line="${ref.line + 1}"]`)) {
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

/** Page coordinates of an element: the layer is placed on the page, not on the window. */
function box(el: Element) {
  const r = el.getBoundingClientRect();
  return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, left: r.left + window.scrollX, width: r.width };
}

function column() {
  const r = box(article);
  const cs = getComputedStyle(article);
  return { left: r.left + parseFloat(cs.paddingLeft), width: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), gutter: r.left };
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
function plusAction(b: { ref: BlockRef; el: HTMLElement }, caret: Caret) {
  const n = commentToChange(notesOf(b.el));
  if (n) openInput({ block: b.ref, anchor: b.el, line: n.line, type: n.type, text: n.text, caret });
  else openInput({ block: b.ref, anchor: b.el });
}
/** A thin line beside the block the "+" belongs to. */
const bar = document.createElement("div");
bar.className = "margin-bar";
bar.hidden = true;
let plusFor: { ref: BlockRef; el: HTMLElement } | null = null;
/** The block last pointed at, for Ctrl+Alt+M. */
let pointed: { ref: BlockRef; el: HTMLElement } | null = null;
let hideTimer: number | undefined;

function showPlus(b: { ref: BlockRef; el: HTMLElement }) {
  clearTimeout(hideTimer);
  plusFor = b;
  const marks = marksOf(b.el);
  const top = marks ? box(marks).bottom + 2 : box(b.el).top + 2;
  plus.show(b.el, { top, left: column().gutter + 12 });
  const title = marks ? "Change the comment" : "Add a comment";
  plus.el.title = marks ? `${title} (+) – a further one: Ctrl+Alt+M` : `${title} (+, Ctrl+Alt+M)`;
  plus.el.setAttribute("aria-label", title);
  const b2 = box(b.el);
  bar.style.top = `${b2.top}px`;
  bar.style.height = `${b2.bottom - b2.top}px`;
  bar.style.left = `${column().left - 8}px`;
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
  /** Changing a comment: its first line in `seen`. */
  line: number | null;
  anchor: HTMLElement;
}
let input: Input | null = null;

function closeInput() {
  input?.el.remove();
  input = null;
}

function placeInput() {
  if (!input) return;
  const c = column();
  const b = box(input.anchor);
  input.el.style.top = `${b.bottom + 6}px`;
  input.el.style.left = `${c.left}px`;
  input.el.style.width = `${Math.min(c.width, 620)}px`;
}

function openInput(opts: { block: BlockRef | null; anchor: HTMLElement; line?: number; type?: CommentType; text?: string; caret?: Caret }) {
  const doc = shown();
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
          const now = shown();
          if (!now) return;
          const content = await removeComment(now.path, me.seen, me.line!);
          if (input === me) closeInput();
          written(content);
        }
      : undefined,
    onSubmit: async (text, chip) => {
      const now = shown();
      if (!now) return;
      const type = (chip ?? lastType) as CommentType;
      const content =
        me.line !== null ? await changeComment(now.path, me.seen, me.line, text) : await addComment(now.path, me.seen, me.block!, type, text);
      if (me.line === null) lastType = type;
      if (input === me) closeInput();
      written(content);
    },
  });
  card.el.classList.add("input-card");
  me = { el: card.el, seen: doc.content, block: opts.block, line: opts.line ?? null, anchor: opts.anchor };
  input = me;
  layer.appendChild(card.el);
  placeInput();
  card.focus(opts.caret);
  card.el.scrollIntoView({ block: "nearest" });
}

/** After the page was rendered anew: the card stays and finds its block again. */
function followInput() {
  if (!input) return;
  const doc = shown();
  if (!doc || allowed() !== "yes") return closeInput();
  if (input.block) {
    const now = relocateBlock(input.seen, doc.content, input.block);
    const el = now && elementOf(now);
    if (el) input.anchor = el;
  }
  if (!input.anchor.isConnected) {
    // The block is gone or not to be found for sure: keep the text, saving will say why it cannot.
    input.anchor = article;
    input.el.style.top = `${box(article).top + 8}px`;
    return;
  }
  placeInput();
}

// ---- Keys -------------------------------------------------------------------------------------

/** The first block that can take a comment and is in view. */
function firstInView(): { ref: BlockRef; el: HTMLElement } | null {
  for (const e of article.querySelectorAll<HTMLElement>("[data-line]")) {
    if (e.getBoundingClientRect().top < 48) continue;
    const b = blockOf(e);
    if (b) return b;
  }
  return null;
}

/** The comments of the text rendered last, for the bar at the foot. */
let listed: Comment[] = [];
let listedOf: string | null = null;

function commentsNow(): Comment[] {
  const doc = shown();
  if (!doc) return [];
  if (listedOf !== doc.content) {
    listed = readComments(doc.content);
    listedOf = doc.content;
  }
  return listed;
}

/** Ctrl+Alt+M and the bar's button: a new comment on the block pointed at last, else the first in view. */
function writeHere() {
  const b = (pointed?.el.isConnected && pointed) || firstInView();
  if (b) openInput({ block: b.ref, anchor: b.el });
}

/** What the bar at the foot shows of the comments. */
const barComments: Comments = {
  all: () => commentsNow().map((c) => ({ open: !c.status, ai: c.type === "ai", text: c.text, line: c.line + 1 })),
  jump: (back) => jump(back),
  get write() {
    return allowed() === "yes" ? writeHere : null;
  },
  inDocument: true,
};

/** The group of marks jumped to last, and where it stood in the window then. */
let jumped: HTMLElement | null = null;
let jumpedAt = 0;

/** The next (or previous) group of marks after the top of the view; the index of its first comment. */
function jump(back: boolean): number | null {
  const groups = [...article.querySelectorAll<HTMLElement>(".notes")];
  if (!groups.length) return null;
  const edge = 56; // below the toolbar
  const at = (g: HTMLElement) => g.getBoundingClientRect().top;
  // From the group jumped to last, while it is still where the jump put it: by position alone the
  // same group would be found again, since it stands below the edge after the jump
  const was = jumped?.isConnected && Math.abs(at(jumped) - jumpedAt) < 8 ? groups.indexOf(jumped) : -1;
  const next =
    was >= 0
      ? groups[(was + (back ? -1 : 1) + groups.length) % groups.length]
      : back
        ? ([...groups].reverse().find((g) => at(g) < edge - 4) ?? groups[groups.length - 1])
        : (groups.find((g) => at(g) > edge + 4) ?? groups[0]);
  window.scrollTo({ top: window.scrollY + at(next) - edge - 40 });
  openNotes(next);
  jumped = next;
  jumpedAt = at(next);
  const first = (JSON.parse(next.dataset.notes ?? "[]") as { line: number }[])[0];
  const i = first ? commentsNow().findIndex((c) => c.line === first.line) : -1;
  return i >= 0 ? i : null;
}

// ---- Wiring -----------------------------------------------------------------------------------

export function initAnnotate(doc: HTMLElement, current: () => Shown | null, onWritten: (content: string) => void) {
  article = doc;
  shown = current;
  written = onWritten;
  document.body.appendChild(layer);
  layer.prepend(bar);
  setComments(barComments);

  article.addEventListener("mousemove", (e) => {
    if (allowed() !== "yes") return;
    const t = e.target as Element;
    if (t === article) {
      // The margin: keep the button for the way to it
      clearTimeout(hideTimer);
      if (plusFor) showPlus(plusFor);
      return;
    }
    if (t.closest(".notes, .note-card")) return hidePlus(); // the marks have their own card
    // In a list's own padding (where the bullets or numbers stand) the pointer is on the list, not
    // on an item: take the item at that height, since a single item is what one comments on
    const b = blockOf(t instanceof HTMLElement && (t.tagName === "UL" || t.tagName === "OL") ? (itemAt(t, e.clientY) ?? t) : t);
    if (b) {
      pointed = b;
      showPlus(b);
    }
  });
  article.addEventListener("mouseleave", (e) => {
    if (e.relatedTarget !== plus.el) hidePlus(true);
  });
  // The frame hides the button itself when the pointer leaves it; the line beside the block goes too
  plus.el.addEventListener("mouseenter", () => clearTimeout(hideTimer));
  plus.el.addEventListener("mouseleave", (e) => {
    if (!article.contains(e.relatedTarget as Node)) hidePlus(true);
  });

  setNoteActions({
    allowed,
    tick: async (line, done) => {
      const d = shown();
      if (d) written(await tickComment(d.path, d.content, line, done));
    },
    remove: async (line) => {
      const d = shown();
      if (d) written(await removeComment(d.path, d.content, line));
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
  window.addEventListener("resize", () => {
    hidePlus();
    placeInput();
  });
}

/** After every rendering: the page has new elements. */
export function afterRender() {
  hidePlus();
  pointed = null;
  followInput();
}
