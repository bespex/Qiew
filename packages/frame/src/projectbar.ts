/*
 * The bar at the foot of the window (docs/BEDIENKONZEPT.md, 2; user, 2026-12-09): what is there
 * only because of how the viewer was opened, so the toolbar above keeps to the file.
 *
 * - left: the comments of the document, when it has some or may take some (write one, how many,
 *   previous / next with Shift+F8 / F8), then the project and where the file lies in it,
 * - right: "Copy reference" for the chat of an AI session and, while there are open comments for
 *   the AI, "Copy reference with comments".
 *
 * The project part comes with `--reference-root` (CodeDeck names its project); the comments come
 * from the app (`setComments`), also without CodeDeck where a document has comments. Without either
 * there is no bar and the window looks as it did. The same in every app: never a lone symbol, since
 * the path is always beside the reference.
 */
import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { appId } from "./app";
import { BUBBLE_ICON } from "./annotate";
import { addKeyHelp, keyLabel, onKeys, withKey } from "./keys";

/** One comment of the document, in the order of the document. */
export interface BarComment {
  /** Not ticked off. */
  open: boolean;
  /** For the AI (Marq's `@ai`; every comment in Dirq). */
  ai: boolean;
  text: string;
  /** Line in the file, from 1. */
  line?: number;
  /** The file it is on, where the document has several (the files of a patch, as referenced). */
  file?: string;
}

/** What an app tells about the comments of its document. */
export interface Comments {
  /** All comments, in the order of the document. */
  all(): BarComment[];
  /** Goes to the next (or previous) one; the index in `all()` it went to, if the app knows it. */
  jump(back: boolean): number | null | void;
  /** Writes a new comment where the reader is; null where comments may not be written. */
  write: (() => void) | null;
  /**
   * Whether the comments are written into the document (Marq, Hyqe): the reference then asks the
   * AI to delete each once done. Dirq's go to CodeDeck and are only listed.
   */
  inDocument: boolean;
  /** Dirq: shows the list of the comments. */
  list?: () => void;
  /** Dirq: whether its comments reach CodeDeck; null when they are not sent. */
  delivery?: () => { connected: boolean; unsent: number; retry: () => void } | null;
}

const ICON = {
  write: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path d="M12 7.5v5M9.5 10h5"/></svg>`,
  up: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>`,
  down: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  list: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>`,
  quote: `<path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" /><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z" />`,
  done: `<svg viewBox="0 0 24 24" aria-hidden="true" class="icon-done"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>`,
};
/** CodeDeck's quote mark (Lucide `quote`): a reference for the AI. */
const REFERENCE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" class="icon-copy">${ICON.quote}</svg>${ICON.done}`;
/** The quote mark with a small bubble at its foot: the reference and the comments in it. */
const WITH_COMMENTS_ICON =
  `<span class="pb-with icon-copy"><svg viewBox="0 0 24 24" aria-hidden="true" class="pb-quote">${ICON.quote}</svg>` +
  `<span class="pb-badge">${BUBBLE_ICON}</span></span>${ICON.done}`;

/** At most this many comments are named one by one (as CodeDeck does); the AI finds the rest. */
const NAMED = 30;

let comments: Comments | null = null;
/** Where the last jump went, while it is still the comment there. */
let at: number | null = null;
let reference: string | null = null;
/** What "Copy reference" copies; by default the path of the file shown (see `setReferenceSource`). */
let referenceSource: () => Promise<string | null> = () => invoke<string | null>("ai_reference").catch(() => null);
/** The name of the project the references are relative to (`--reference-root`). */
let project: string | null = null;
/** For an app whose reference names several files (Dirq): what the bar shows instead of the path. */
let describe: ((reference: string) => { label: string; title: string }) | null = null;

let bar: HTMLElement | null = null;
const part = (id: string) => bar!.querySelector<HTMLElement>(`#${id}`)!;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, html = "") {
  const node = document.createElement(tag);
  node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

function button(id: string, icon: string, title: string, run: () => void, ai = false) {
  const b = el("button", ai ? "tb-btn tb-ai" : "tb-btn", icon);
  b.id = id;
  b.type = "button";
  b.title = b.ariaLabel = title;
  b.addEventListener("click", run);
  return b;
}

async function copy(btn: HTMLElement, text: string | null) {
  if (!text) return;
  try {
    await writeText(text);
    btn.classList.add("done");
    clearTimeout(Number(btn.dataset.doneTimer));
    btn.dataset.doneTimer = String(window.setTimeout(() => btn.classList.remove("done"), 1400));
  } catch (err) {
    console.error(`${appId()}: copy failed`, err);
  }
}

/** The open comments for the AI. */
const forAi = () => (comments?.all() ?? []).filter((c) => c.open && c.ai);

/**
 * The reference with the open comments for the AI, worded as CodeDeck words its "Reference with
 * comments" (src/reference.ts there), so the AI reads the same wherever it was copied. In English,
 * as everything the AI gets.
 */
export function withComments(reference: string, open: BarComment[], inDocument: boolean): string {
  if (!open.length) return reference;
  const several = reference.includes("\n");
  const where = (c: BarComment) => [c.file, c.line].filter((x) => x != null).join(":") || "";
  const lines = open.slice(0, NAMED).map((c) => {
    const w = where(c);
    return `- ${w ? (c.file || several ? w : `line ${w}`) + ": " : ""}${c.text.replace(/\s*\n\s*/g, " ")}`;
  });
  if (open.length > NAMED) lines.push(`- and ${open.length - NAMED} more`);
  if (inDocument) {
    const count = open.length === 1 ? "the open @ai comment" : `the ${open.length} open @ai comments`;
    return [
      `${reference}: work through ${count} in it. A comment that begins with \`@ai\` is an instruction at its place; in Markdown and HTML it is about the block or element that follows it. Do what it asks, then delete the comment; leave one in place if you are unsure, and say why.`,
      ...lines,
    ].join("\n");
  }
  const head = several ? ["The changes in these files:", ...reference.split("\n").map((f) => `- ${f}`)] : [`The changes in ${reference}`];
  const ask = open.length === 1 ? "Do what the comment on its line asks:" : `Do what the ${open.length} comments on their lines ask:`;
  return [...head, ask, ...lines].join("\n");
}

function build() {
  bar = el("footer", "pbar");
  bar.id = "pbar";
  bar.hidden = true;
  const left = el("div", "pb-group pb-left");
  const right = el("div", "pb-group pb-right");

  const cm = el("div", "pb-part");
  cm.id = "pb-comments";
  const write = button("pb-write", ICON.write, withKey("Write a comment", "comment"), () => comments?.write?.());
  const count = el("button", "pb-count");
  count.id = "pb-count";
  count.type = "button";
  count.addEventListener("click", () => (comments?.list ? comments.list() : go(false)));
  const prev = button("pb-prev", ICON.up, withKey("Previous comment", "prevComment"), () => go(true));
  const next = button("pb-next", ICON.down, withKey("Next comment", "nextComment"), () => go(false));
  const list = button("pb-list", ICON.list, "Show the list of comments", () => comments?.list?.());
  cm.append(write, count, prev, next, list);

  const where = el("div", "pb-part pb-where");
  where.id = "pb-where";
  where.append(el("span", "pb-project"), el("span", "pb-path"));

  const delivery = el("button", "pb-chip");
  delivery.id = "pb-delivery";
  delivery.type = "button";
  delivery.addEventListener("click", () => comments?.delivery?.()?.retry());

  const refs = el("div", "pb-part");
  refs.id = "pb-refs";
  const ref = button("pb-ref", REFERENCE_ICON, withKey("Copy Reference for the AI", "reference"), () => void copy(ref, reference), true);
  const refc = button("pb-ref-comments", WITH_COMMENTS_ICON, "Copy Reference with Comments for the AI", () => {
    if (reference && comments) void copy(refc, withComments(reference, forAi(), comments.inDocument));
  }, true);
  refs.append(ref, refc);

  left.append(cm, where);
  right.append(delivery, refs);
  bar.append(left, right);
  document.body.append(bar);
}

function go(back: boolean) {
  if (!comments || !comments.all().length) return;
  const i = comments.jump(back);
  at = typeof i === "number" ? i : null;
  draw();
}

/** Shows what there is now; the bar goes when there is nothing. */
function draw() {
  if (!bar) return;
  const all = comments?.all() ?? [];
  const writable = !!comments?.write;
  const showComments = all.length > 0 || writable;
  const open = all.filter((c) => c.open).length;

  part("pb-comments").hidden = !showComments;
  part("pb-write").hidden = !writable;
  const count = part("pb-count");
  count.hidden = !all.length;
  if (at != null && at >= all.length) at = null;
  count.innerHTML = `${BUBBLE_ICON}<span>${at != null ? `<b>${at + 1}</b> / ${all.length}` : all.length}</span>`;
  count.title =
    `${all.length === 1 ? "1 comment" : `${all.length} comments`}${open < all.length ? `, ${open} open` : ""}` +
    (comments?.list ? " – show the list" : ` – go to the next (${keyLabel("nextComment")})`);
  part("pb-prev").hidden = part("pb-next").hidden = !all.length;
  part("pb-list").hidden = !comments?.list || !all.length;

  const where = part("pb-where");
  where.hidden = !reference;
  if (reference) {
    const shown = describe ? describe(reference) : { label: reference, title: reference };
    where.querySelector(".pb-project")!.textContent = project ?? "";
    where.querySelector(".pb-path")!.textContent = shown.label;
    where.title = project ? `${project}: ${shown.title}` : shown.title;
  }

  const d = comments?.delivery?.() ?? null;
  const chip = part("pb-delivery");
  chip.hidden = !d;
  if (d) {
    chip.classList.toggle("warn", d.unsent > 0 || !d.connected);
    chip.innerHTML = `<i></i>${d.unsent ? `${d.unsent} not sent` : d.connected ? "to CodeDeck" : "not connected"}`;
    chip.title = d.unsent
      ? "Some comments did not reach CodeDeck – click to send them again"
      : d.connected
        ? "Comments go to CodeDeck, which gives them to the AI with the next prompt"
        : "Comments stay in this window: CodeDeck did not start it";
  }

  part("pb-refs").hidden = !reference;
  part("pb-ref-comments").hidden = !reference || !forAi().length;

  const shown = showComments || !!reference;
  bar.hidden = !shown;
  document.documentElement.style.setProperty("--pbar-h", shown ? "33px" : "0px");
}

/** Builds the bar, hidden until there is something to show; `initToolbar` calls it. */
export function initProjectBar() {
  if (bar) return;
  build();
  onKeys({
    nextComment: () => go(false),
    prevComment: () => go(true),
    reference: () => {
      if (reference) void copy(part("pb-ref"), reference);
    },
  });
  void invoke<string | null>("reference_project")
    .catch(() => null)
    .then((name) => {
      project = name;
      draw();
    });
}

/** The comments of the document now shown, or null for none; call `refreshBar` when they change. */
export function setComments(source: Comments | null) {
  comments = source;
  at = null;
  addKeyHelp([
    ["nextComment", "Next comment"],
    ["prevComment", "Previous comment"],
  ]);
  draw();
}

/** The comments changed, the document did not: count again. */
export function updateBar() {
  draw();
}

/** F8 / Shift+F8 that reached the app another way (Hyqe: from the page in its frame). */
export function jumpComment(back: boolean) {
  go(back);
}

/** The document or its comments changed: count again, ask for the reference again. */
export async function refreshBar() {
  reference = await referenceSource();
  draw();
}

/**
 * For an app whose document is not one file of the project (Dirq: the files of a patch): what
 * "Copy reference" copies instead, or null for none, and how the bar names it. Asked after each render.
 */
export function setReferenceSource(source: () => Promise<string | null>, label?: (reference: string) => { label: string; title: string }) {
  referenceSource = source;
  describe = label ?? null;
  void refreshBar();
}
