/*
 * Commenting a document from `--stdin --annotate` (docs/ANNOTATE.md, section 4; KOMMENTARE.md): there
 * is no file to write into, so each comment goes to the program that started Marq (CodeDeck, over
 * CODEDECK_SOCKET) and out with the next prompt there. Marq keeps the comments only while the window
 * is open.
 *
 * - the margin button: pointing at a block shows a bubble with an arrow (the comment goes elsewhere,
 *   as in Dirq); a click, Ctrl+Alt+M or "+" opens the input card below the block,
 * - the input card: only @ai (the receiver is the AI), Ctrl+Enter sends, Esc cancels,
 * - the note: below its block, "sending…", "sent to CodeDeck" or "not sent" (with "Send again");
 *   changing sends the same id again, removing sends `block_comment_remove`,
 * - a new version over standard input: each note stays at its block while the block is to be found
 *   (the same text or a near one), else it is shown dimmed at the top; nothing is sent again,
 * - the bar at the foot: the count, F8, whether they reach CodeDeck, and the list with
 *   "Copy as list" (Markdown), the way out where nothing receives them.
 */
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { SHARE_ICON, esc, inputCard, marginButton, noteAction, noteHtml, sendComment, type Caret, type InputCard, type NoteView } from "@qiew/frame/annotate";
import { keepOpenOnEscape } from "@qiew/frame/close";
import { COMMENT_TYPE_INFO, blockSource, type BlockRef } from "@qiew/frame/md-annotate/annotate";
import { setComments, updateBar, type Comments } from "@qiew/frame/projectbar";
import { blockOf, box, column, elementOf, itemAt, layer } from "./annotate-ui";
import { type SentComment, addMessage, findBlock, markdownList, newId, removeMessage } from "./stdin-comments";

/** What the backend says about the stream (stdin.rs, `Session`). */
export interface SendSession {
  annotate: boolean;
  connected: boolean;
  doc: string | null;
}

const AI = COMMENT_TYPE_INFO.ai.colour;
const GOES = "Comment for the AI: goes to CodeDeck and out with your next prompt.";
const STAYS = "Comment for the AI: CodeDeck is not connected, so it stays only here in this window. Copy the comments as a list.";

let article: HTMLElement;
let session: SendSession;
let content = () => "";
/** After notes were placed or removed: the page's height changed. */
let relaid = () => {};

let comments: SentComment[] = [];
/** The text the comments' blocks refer to. */
let placedFor = "";

type Block = { ref: BlockRef; el: HTMLElement };

interface Draft {
  block: BlockRef;
  /** The block's source when the card was opened, to find it again in a new version. */
  quote: string;
  /** Changing a comment: its id. */
  editing?: string;
  card: InputCard;
  anchor: HTMLElement;
}
let draft: Draft | null = null;

const active = () => session?.annotate === true;

// ---- the margin button ------------------------------------------------------------------------

const plus = marginButton({
  layer,
  icon: SHARE_ICON,
  title: () => (session?.connected ? GOES : STAYS),
  onClick: () => plusFor && openDraft(plusFor),
});
let plusFor: Block | null = null;
/** The block pointed at last, for Ctrl+Alt+M. */
let pointed: Block | null = null;

function showPlus(b: Block) {
  plusFor = b;
  plus.show(b.el, { top: box(b.el).top + 2, left: column().gutter + 12 });
}

function hidePlus(later = false) {
  plus.hide(later);
  if (!later) plusFor = null;
}

// ---- the input card ---------------------------------------------------------------------------

function closeDraft() {
  draft?.card.el.remove();
  draft = null;
  placeNotes();
}

function placeDraft() {
  if (!draft) return;
  const c = column();
  const lost = !draft.anchor.isConnected || draft.anchor === article;
  draft.card.el.style.top = `${lost ? box(article).top + 8 : box(draft.anchor).bottom + 6}px`;
  draft.card.el.style.left = `${c.left}px`;
  draft.card.el.style.width = `${Math.min(c.width, 620)}px`;
}

function openDraft(b: Block, editing?: SentComment, caret: Caret = "end") {
  if (!active()) return;
  draft?.card.el.remove();
  hidePlus();
  const card = inputCard({
    title: editing ? "Change comment" : "New comment",
    text: editing?.text,
    placeholder: "A comment for the AI …",
    note: session.connected ? GOES : STAYS,
    hint: `Ctrl+Enter ${session.connected ? "sends" : "adds"}, Esc cancels`,
    submit: session.connected ? "Send to CodeDeck" : editing ? "Change" : "Add",
    chips: [{ id: "ai", label: "@ai", colour: AI, title: COMMENT_TYPE_INFO.ai.title }],
    chip: "ai",
    lockChip: true,
    onCancel: () => closeDraft(),
    onSubmit: (text) => submitDraft(text),
  });
  card.el.classList.add("input-card");
  draft = { block: b.ref, quote: blockSource(content(), b.ref) ?? "", editing: editing?.id, card, anchor: b.el };
  layer.append(card.el);
  placeNotes();
  placeDraft();
  card.focus(caret);
  card.el.scrollIntoView({ block: "nearest" });
}

function submitDraft(text: string) {
  if (!draft) return;
  const was = draft.editing ? comments.find((c) => c.id === draft!.editing) : undefined;
  const block = draft.anchor === article ? (was?.block ?? draft.block) : draft.block;
  let c: SentComment;
  if (was) {
    // Sent again with the same id, it replaces the one the receiver has
    was.text = text;
    c = was;
  } else {
    c = { id: newId(), block, quote: draft.quote, text, state: "unsent" };
    comments.push(c);
  }
  draft.card.el.remove();
  draft = null;
  void send(c);
}

// ---- sending ----------------------------------------------------------------------------------

async function send(c: SentComment) {
  // Where the block is now and what it says: what the receiver quotes
  if (!c.lost) c.quote = blockSource(content(), c.block) ?? c.quote;
  if (!session.connected) {
    c.state = "unsent";
    c.error = session.doc ? "CodeDeck is not connected." : "No --id: the comment cannot be sent.";
    return refresh();
  }
  c.state = "sending";
  refresh();
  try {
    await sendComment("", addMessage(c, session.doc));
    c.state = "sent";
    c.error = undefined;
  } catch (err) {
    c.state = "unsent";
    c.error = String(err);
  }
  refresh();
}

async function remove(c: SentComment) {
  // What the receiver has, it is told to drop; what it never got goes here only
  if (c.state === "sent") {
    try {
      await sendComment("", removeMessage(c, session.doc));
    } catch (err) {
      c.error = `Could not remove it there: ${err}`;
      return refresh();
    }
  }
  comments = comments.filter((x) => x !== c);
  refresh();
}

// ---- the notes --------------------------------------------------------------------------------

function noteOf(c: SentComment, where: boolean): string {
  const badges: NonNullable<NoteView["badges"]> = [];
  if (c.lost) badges.push({ text: "block changed" });
  if (c.state === "sending") badges.push({ text: "sending…" });
  else if (c.state === "sent") badges.push({ text: "sent to CodeDeck", title: "CodeDeck has it; it goes to the AI with your next prompt" });
  else badges.push({ text: "not sent", warn: true, title: c.error, action: session.connected ? { act: "resend", label: "Send again" } : undefined });
  const view: NoteView = {
    id: c.id,
    text: c.text,
    colour: AI,
    label: "@ai",
    where: where ? `Line ${c.block.line + 1}: ${c.quote.split("\n")[0].slice(0, 80)}` : undefined,
    badges,
    lost: c.lost,
    warn: c.state === "unsent",
    tools: ["edit", "remove"],
    error: c.state === "sent" ? c.error : undefined,
  };
  return `<div class="sent-box">${noteHtml(view)}</div>`;
}

/** Where a note goes after its block: into a list item, else after the block. */
function insertAfter(el: HTMLElement, html: string) {
  if (el.tagName === "LI") el.insertAdjacentHTML("beforeend", html);
  else el.insertAdjacentHTML("afterend", html);
}

/** Puts the notes below their blocks (the one being changed is the card instead). */
function placeNotes() {
  if (!article) return;
  article.querySelectorAll(".sent-notes").forEach((n) => n.remove());
  if (!active()) return;
  const at = new Map<HTMLElement, SentComment[]>();
  const elsewhere: SentComment[] = [];
  for (const c of [...comments].sort((a, b) => a.block.line - b.block.line)) {
    if (draft?.editing === c.id) continue;
    const el = !c.lost && elementOf(c.block);
    if (el) at.set(el, [...(at.get(el) ?? []), c]);
    else elsewhere.push(c);
  }
  for (const [el, list] of at) insertAfter(el, `<div class="sent-notes">${list.map((c) => noteOf(c, false)).join("")}</div>`);
  if (elsewhere.length) {
    article.insertAdjacentHTML(
      "afterbegin",
      `<div class="sent-notes lost-notes"><div class="sent-hint">Their blocks are not in this version:</div>${elsewhere.map((c) => noteOf(c, true)).join("")}</div>`,
    );
  }
  placeDraft();
  relaid();
}

/** After a comment changed: the notes, the list and the bar. */
function refresh() {
  placeNotes();
  showList();
  updateBar();
}

/** The page was rendered anew: the notes find their blocks again, the card too. */
export function afterSendRender() {
  if (!active()) return;
  hidePlus();
  pointed = null;
  const now = content();
  if (now !== placedFor) {
    for (const c of comments) {
      const found = findBlock(now, c.block, c.quote);
      c.lost = !found;
      if (found) c.block = found;
    }
    if (draft) {
      const found = findBlock(now, draft.block, draft.quote);
      if (found) draft.block = found;
      draft.anchor = (found && elementOf(found)) || article;
    }
    placedFor = now;
  } else if (draft) {
    draft.anchor = elementOf(draft.block) ?? article;
  }
  refresh();
}

// ---- the list ---------------------------------------------------------------------------------

const list = document.createElement("div");
list.className = "sent-list";
list.hidden = true;

function showList(warning?: string) {
  if (list.hidden) return;
  const unsent = comments.filter((c) => c.state === "unsent");
  const entries = [...comments]
    .sort((a, b) => a.block.line - b.block.line)
    .map(
      (c) =>
        `<a class="sent-entry${c.lost ? " lost" : ""}${c.state === "unsent" ? " unsent" : ""}" data-go="${c.id}">` +
        `<span class="where">${c.block.line + 1}</span><span class="txt">${esc(c.text.split("\n")[0])}</span></a>`,
    )
    .join("");
  list.innerHTML =
    (warning ? `<div class="sent-warn">${esc(warning)}</div>` : "") +
    `<div class="sent-title">Comments${comments.length ? ` · ${comments.length}` : ""}</div>` +
    (session.connected ? "" : `<div class="sent-hint">Nothing receives them: they stay in this window. Copy them as a list.</div>`) +
    (entries || `<div class="sent-hint">Point at a block and click the bubble, or press Ctrl+Alt+M.</div>`) +
    `<div class="sent-actions">` +
    (comments.length ? `<button type="button" data-do="copy">Copy as list</button>` : "") +
    (session.connected && unsent.length ? `<button type="button" data-do="resend" class="primary">Send ${unsent.length} again</button>` : "") +
    `<button type="button" data-do="close">Close</button></div>`;
}

function toggleList(open = list.hidden) {
  list.hidden = !open;
  showList();
}

list.addEventListener("click", async (e) => {
  const t = e.target as HTMLElement;
  const go = t.closest<HTMLElement>("[data-go]")?.dataset.go;
  if (go) return goTo(go);
  const what = t.closest<HTMLElement>("[data-do]")?.dataset.do;
  if (what === "copy") {
    await writeText(markdownList([...comments].sort((a, b) => a.block.line - b.block.line))).catch(() => {});
    t.textContent = "Copied";
    setTimeout(() => showList(), 1200);
  } else if (what === "resend") {
    for (const c of comments.filter((x) => x.state === "unsent")) void send(c);
  } else if (what === "close") toggleList(false);
});

function goTo(id: string) {
  const note = article.querySelector<HTMLElement>(`.sent-notes .qa-note[data-id="${id}"]`);
  if (!note) return;
  window.scrollTo({ top: window.scrollY + note.getBoundingClientRect().top - window.innerHeight / 3 });
  note.classList.add("launch-line");
  setTimeout(() => note.classList.remove("launch-line"), 900);
}

/** The comment the bar went to last. */
let barAt: string | null = null;

const ordered = () => [...comments].sort((a, b) => a.block.line - b.block.line);

const barComments: Comments = {
  all: () => (active() ? ordered().map((c) => ({ open: true, ai: true, text: c.text, line: c.block.line + 1 })) : []),
  jump: (back) => {
    const all = ordered();
    if (!all.length) return null;
    const was = all.findIndex((c) => c.id === barAt);
    const i = was < 0 ? (back ? all.length - 1 : 0) : (was + (back ? -1 : 1) + all.length) % all.length;
    barAt = all[i].id;
    goTo(barAt);
    return i;
  },
  inDocument: false,
  list: () => toggleList(),
  delivery: () =>
    active()
      ? {
          connected: session.connected,
          unsent: session.connected ? comments.filter((c) => c.state === "unsent").length : 0,
          retry: () => {
            for (const c of comments.filter((x) => x.state === "unsent")) void send(c);
          },
        }
      : null,
};

// ---- wiring -----------------------------------------------------------------------------------

/** The first block in view. */
function firstInView(): Block | null {
  for (const e of article.querySelectorAll<HTMLElement>("[data-line]")) {
    if (e.getBoundingClientRect().top < 48) continue;
    const b = blockOf(e);
    if (b) return b;
  }
  return null;
}

/**
 * Started with `--stdin`: with `--annotate` its blocks may be commented, the comments are sent.
 * `text` gives the document shown; `onRelaid` is told when notes changed the page's height.
 */
export function initSend(doc: HTMLElement, s: SendSession, text: () => string, onRelaid: () => void) {
  session = s;
  if (!active()) return;
  article = doc;
  content = text;
  relaid = onRelaid;
  document.body.append(list);
  setComments(barComments);

  // Comments that reached nobody would go with the window: the first Esc says so
  let warned = 0;
  keepOpenOnEscape(() => {
    const unsent = comments.filter((c) => c.state !== "sent").length;
    if (!unsent || Date.now() - warned < 4000) return false;
    warned = Date.now();
    list.hidden = false;
    showList(`${unsent === 1 ? "1 comment" : `${unsent} comments`} not sent: they go with the window. Copy them as a list. Esc again closes anyway.`);
    return true;
  });

  article.addEventListener("mousemove", (e) => {
    const t = e.target as Element;
    if (t === article) {
      if (plusFor) showPlus(plusFor); // the margin: keep the button for the way to it
      return;
    }
    if (t.closest(".sent-notes")) return hidePlus();
    const b = blockOf(t instanceof HTMLElement && (t.tagName === "UL" || t.tagName === "OL") ? (itemAt(t, e.clientY) ?? t) : t);
    if (b) {
      pointed = b;
      showPlus(b);
    }
  });
  article.addEventListener("mouseleave", (e) => {
    if (e.relatedTarget !== plus.el) hidePlus(true);
  });

  article.addEventListener("click", (e) => {
    const action = noteAction(e);
    if (!action) return;
    const c = comments.find((x) => x.id === action.id);
    if (!c) return;
    if (action.act === "edit") {
      const el = !c.lost && elementOf(c.block);
      openDraft({ ref: c.block, el: el || article }, c, "start");
    } else if (action.act === "remove") void remove(c);
    else if (action.act === "resend") void send(c);
  });

  document.addEventListener("keydown", (e) => {
    const field = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
    if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "m") {
      e.preventDefault();
      const b = (pointed?.el.isConnected && pointed) || firstInView();
      if (b) openDraft(b);
    } else if (e.key === "+" && !e.ctrlKey && !e.altKey && !e.metaKey && !field && plusFor?.el.isConnected) {
      e.preventDefault();
      openDraft(plusFor);
      // The key is still going down: take the focus once more after it
      setTimeout(() => draft?.card.textarea.focus(), 0);
    }
  });
  window.addEventListener("resize", () => {
    hidePlus();
    placeDraft();
  });
}
