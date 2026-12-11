/*
 * Shows the comments of the document (annotate.ts) where they stand: a small mark per comment in the
 * left margin, in the colour of its type, beside the block it belongs to. Pointing at the marks
 * shows their text in a card; a click keeps the card open.
 *
 * Without --annotate that is all. With it, the card also offers what can be done to a comment:
 * tick it (done ⇄ open), change it, delete it, and add another one to the block. What these do is
 * up to the caller (setNoteActions); the card only asks.
 *
 * The marks take no room, so the page looks exactly as without comments. They are made while
 * rendering, from the comments' own html_block tokens (DOMPurify would remove the comments).
 */
import type MarkdownIt from "markdown-it";
import { commentToChange, esc, markHtml, noteAction, noteClicked, noteHtml, type Caret } from "../annotate";
import { COMMENT_TYPE_INFO, STATUSES, bodyStart, parseComment, type At, type BlockRef, type CommentType, type Status } from "./annotate";
import { parseCellComment, type CellKind } from "./cells";

type Token = ReturnType<InstanceType<typeof MarkdownIt>["parse"]>[number];

interface Note {
  type: CommentType;
  status: Status | null;
  text: string;
  /** The first line of the comment in the file, counted from 0. */
  line: number;
  /** Only in a table cell: which of the comments of its line. */
  nth?: number;
}

/** A note's id in the page: its line, with a table comment also its place in the line. */
const idOf = (n: Note) => (n.nth === undefined ? String(n.line) : `${n.line}.${n.nth}`);
const atId = (id: string): At => {
  const [line, nth] = id.split(".").map(Number);
  return nth === undefined ? line : { line, nth };
};

export { esc };
export const colour = (type: CommentType) => `color-mix(in oklab, ${COMMENT_TYPE_INFO[type].colour} 70%, var(--sx-ink))`;

function noteOf(tok: Token): Note | null {
  if (tok.type !== "html_block" || !tok.map) return null;
  const c = parseComment(tok.content);
  return c && { type: c.type, status: c.status, text: c.text, line: tok.map[0] };
}

/** Teaches `md` to turn the comments before a block into one group of marks. */
export function installNotes(md: InstanceType<typeof MarkdownIt>) {
  md.core.ruler.push("notes", (state) => {
    const start = bodyStart(state.src);
    const out: Token[] = [];
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const first = tokens[i];
      const note = noteOf(first);
      if (!note || note.line < start) {
        out.push(first);
        continue;
      }
      const notes = [note];
      while (i + 1 < tokens.length && noteOf(tokens[i + 1])) notes.push(noteOf(tokens[++i])!);
      const next = tokens[i + 1];
      const orphan = !next || next.nesting === -1 || !next.map;
      const group = new state.Token("marq_notes", "", 0);
      group.block = true;
      group.map = first.map;
      group.level = first.level;
      group.meta = { notes, target: orphan ? null : { line: next.map![0], type: next.type } };
      out.push(group);
    }
    state.tokens = out;
    cellNotes(state.tokens, start, state.Token);
  });

  md.renderer.rules.marq_notes = (tokens, idx) => {
    const { notes, target } = tokens[idx].meta as { notes: Note[]; target: BlockRef | null };
    const open = notes.filter((n) => !n.status).length;
    const label = `${notes.length === 1 ? "1 comment" : `${notes.length} comments`}${open < notes.length ? `, ${open} open` : ""}`;
    const marks = notes.map((n) => markHtml(colour(n.type), !!n.status)).join("");
    const at = target ? ` data-target="${keyOf(target)}"` : "";
    const cell = target?.type === "tr_open" ? " in-row" : target?.type === "column" ? " in-column" : "";
    return (
      `<button type="button" class="notes${cell}${target ? "" : " orphan"}" aria-label="${label}" title="${label} (F8)"${at} ` +
      `data-notes="${esc(JSON.stringify(notes))}">${marks}</button>\n`
    );
  };
}

/** What `data-target` says of a block. */
export const keyOf = (b: BlockRef) => `${b.line}:${b.type}${b.col === undefined ? "" : `:${b.col}`}`;

/**
 * The comments in table cells (cells.ts) become marks in their cell: one group for the row, one for
 * the column. Their `nth` counts through the line, as annotate.ts does.
 */
function cellNotes(tokens: Token[], start: number, TokenClass: new (type: string, tag: string, nesting: 0) => Token) {
  let table = 0;
  let line = -1;
  let col = 0;
  let nth = 0;
  for (const tok of tokens) {
    if (tok.type === "table_open" && tok.map) table = tok.map[0];
    else if (tok.type === "tr_open" && tok.map) [line, col, nth] = [tok.map[0], 0, 0];
    else if (tok.type === "tr_close") line = -1;
    else if (tok.type === "th_close" || tok.type === "td_close") col++;
    else if (tok.type === "inline" && line >= start && tok.children) {
      const found: Record<CellKind, Note[]> = { zeile: [], spalte: [] };
      const rest = tok.children.filter((child) => {
        const c = child.type === "html_inline" ? parseCellComment(child.content) : null;
        if (!c) return true;
        const status = (STATUSES as readonly string[]).includes(c.word ?? "") ? (c.word as Status) : null;
        found[c.kind].push({ type: c.type as CommentType, status, text: c.text, line, nth: nth++ });
        return false;
      });
      for (const kind of ["zeile", "spalte"] as const) {
        if (!found[kind].length) continue;
        const group = new TokenClass("marq_notes", "", 0);
        const target = kind === "zeile" ? { line, type: "tr_open" } : { line: table, type: "column", col };
        group.meta = { notes: found[kind], target };
        rest.push(group);
      }
      tok.children = rest;
    }
  }
}

/** The block a group of marks belongs to (null: none follows it). */
export function targetOf(group: HTMLElement): BlockRef | null {
  const t = group.dataset.target?.split(":");
  return t ? { line: Number(t[0]), type: t[1], ...(t[2] !== undefined && { col: Number(t[2]) }) } : null;
}

// ---- What can be done (with --annotate) -------------------------------------------------------

export interface NoteActions {
  /** Whether the file can be changed now: started with --annotate for it, and writable. */
  allowed(): "yes" | "no" | "read-only";
  tick(at: At, done: boolean): Promise<void>;
  remove(at: At): Promise<void>;
  /** Opens the input for changing the comment; `group` is where it stands. */
  edit(group: HTMLElement, at: At, type: CommentType, text: string, caret: Caret): void;
  /** Opens the input for a new comment on the block of `group`. */
  add(group: HTMLElement): void;
}

let actions: NoteActions | null = null;

export function setNoteActions(a: NoteActions) {
  actions = a;
}

// ---- The card ---------------------------------------------------------------------------------

let article: HTMLElement;
let card: HTMLElement | null = null;
let shownFor: HTMLElement | null = null;
let pinned = false;
/** After a change of our own: the card to open again once the page is rendered anew. */
let reopen: BlockRef | null = null;

function cardHtml(group: HTMLElement): string {
  const notes = JSON.parse(group.dataset.notes ?? "[]") as Note[];
  const allowed = actions?.allowed() ?? "no";
  const head = group.classList.contains("orphan") ? `<div class="note-orphan">No block follows these comments.</div>` : "";
  // Each comment is the frame's note, as in Dirq; its id is its first line in the file
  const rows = notes
    .map((n) =>
      noteHtml({
        id: idOf(n),
        text: n.text,
        colour: colour(n.type),
        label: `@${n.type}`,
        badges: n.status ? [{ text: n.status }] : [],
        done: !!n.status,
        tools: allowed === "yes" ? [n.status ? "reopen" : "tick", "edit", "remove"] : [],
      }),
    )
    .join("");
  const foot =
    allowed === "yes" && !group.classList.contains("orphan")
      ? `<div class="note-foot"><button type="button" data-act="add" title="Add a comment (Ctrl+Alt+M)">+ Comment</button></div>`
      : allowed === "read-only"
        ? `<div class="note-foot note-hint">The file is read-only.</div>`
        : "";
  return head + rows + foot + `<div class="note-error" hidden></div>`;
}

function show(group: HTMLElement) {
  if (shownFor === group && card) return;
  hide();
  shownFor = group;
  group.classList.add("active");
  card = document.createElement("div");
  card.className = "note-card";
  card.setAttribute("role", "note");
  card.innerHTML = cardHtml(group);
  article.appendChild(card);
  // Beside the marks, into the text; never past the right edge of the page. Measured on the screen
  // and taken back to the page's own pixels: the marks may sit deeper than in the page itself, and
  // the page may be scaled (Shoqe's slides).
  const page = article.getBoundingClientRect();
  const marks = group.getBoundingClientRect();
  const scale = article.offsetWidth ? page.width / article.offsetWidth : 1;
  const top = (marks.top - page.top) / scale - 6;
  const left = (marks.right - page.left) / scale + 6;
  card.style.top = `${top}px`;
  card.style.left = `${Math.max(0, Math.min(left, article.clientWidth - card.offsetWidth - 8))}px`;
}

function pin(group: HTMLElement) {
  show(group);
  pinned = true;
  group.classList.add("pinned");
}

function hide() {
  card?.remove();
  card = null;
  shownFor?.classList.remove("active", "pinned");
  shownFor = null;
  pinned = false;
}

/** Closes the card; a new rendering of the page calls it, since the marks are new then. */
export function resetNotes() {
  hide();
}

/**
 * After the page was rendered anew: opens the card again that was open when we changed the file.
 * `find` tells where that block is now.
 */
export function restoreNotes(find: (block: BlockRef) => BlockRef | null) {
  const was = reopen;
  reopen = null;
  if (!was) return;
  const now = find(was);
  if (!now) return;
  const group = article.querySelector<HTMLElement>(`.notes[data-target="${keyOf(now)}"]`);
  if (group) pin(group);
}

/** Opens and keeps open the card of `group` (F8, after a change). */
export function openNotes(group: HTMLElement) {
  pin(group);
}

/** Opens the comment of `group` on `line` for changing, by default the one "+" would take; false if it cannot. */
function editNote(group: HTMLElement, caret: Caret, id?: string): boolean {
  if (actions?.allowed() !== "yes") return false;
  const notes = JSON.parse(group.dataset.notes ?? "[]") as Note[];
  const note = id === undefined ? commentToChange(notes) : notes.find((n) => idOf(n) === id);
  if (!note) return false;
  actions.edit(group, atId(idOf(note)), note.type, note.text, caret);
  return true;
}

/** The "+" key while a card is open: changes the note pointed at, else the one "+" would take. */
export function editOpenNote(): boolean {
  if (!card || !shownFor) return false;
  const pointed = card.querySelector<HTMLElement>(".qa-note:hover")?.dataset.id;
  return editNote(shownFor, "end", pointed);
}

/** What a button in the card asks for: a note's tool (frame), or adding one to the block. */
async function act(act: string, id: string) {
  const group = shownFor;
  if (!group || !actions || !card) return;
  const errorBox = card.querySelector<HTMLElement>(".note-error")!;
  const fail = (err: unknown) => {
    errorBox.hidden = false;
    errorBox.textContent = String(err instanceof Error ? err.message : err);
  };
  const notes = JSON.parse(group.dataset.notes ?? "[]") as Note[];
  const note = notes.find((n) => idOf(n) === id);
  switch (act) {
    case "add":
      return actions.add(group);
    case "edit":
      if (note) actions.edit(group, atId(id), note.type, note.text, "start");
      return;
    case "remove":
      // The frame asked first (the first click on the bin only turns it red)
      reopen = notes.length > 1 ? targetOf(group) : null;
      return actions.remove(atId(id)).catch((e) => ((reopen = null), fail(e)));
    case "tick":
    case "reopen":
      reopen = targetOf(group);
      return actions.tick(atId(id), !note?.status).catch((e) => ((reopen = null), fail(e)));
  }
}

export function initNotes(doc: HTMLElement) {
  article = doc;
  // Pointing: the card follows the marks; moving from the marks onto the card keeps it.
  let leaving: number | undefined;
  article.addEventListener("mouseover", (e) => {
    const t = e.target as Element;
    const group = t.closest<HTMLElement>(".notes");
    if (group || t.closest(".note-card")) clearTimeout(leaving);
    if (group && !pinned) show(group);
  });
  article.addEventListener("mouseout", (e) => {
    if (pinned || !shownFor) return;
    const to = e.relatedTarget as Element | null;
    if (to?.closest(".notes, .note-card")) return;
    clearTimeout(leaving);
    leaving = window.setTimeout(() => !pinned && hide(), 250);
  });
  // With --annotate a click on the marks or on a note's text changes that comment. Without, a click
  // keeps the card open, a second click or one elsewhere closes it.
  article.addEventListener("click", (e) => {
    const t = e.target as Element;
    const button = t.closest<HTMLButtonElement>(".note-card button[data-act]");
    if (button) {
      e.stopPropagation();
      pinned = true;
      shownFor?.classList.add("pinned");
      if (button.dataset.act === "add") void act("add", "");
      else {
        const asked = noteAction(e);
        if (asked) void act(asked.act, String(asked.id));
      }
      return;
    }
    const clicked = t.closest(".note-card") ? noteClicked(e) : null;
    if (clicked !== null && shownFor && editNote(shownFor, "start", String(clicked))) return e.stopPropagation();
    const group = t.closest<HTMLElement>(".notes");
    if (group) {
      e.stopPropagation();
      if (editNote(group, "start")) return;
      if (pinned && shownFor === group) return hide();
      pin(group);
    } else if (pinned && !t.closest(".note-card")) {
      hide();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && card && !(e.target as Element).closest?.(".qa-input")) {
      e.preventDefault();
      hide();
    }
  });
}
