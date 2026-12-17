/**
 * Comments on a document from `--stdin --annotate` (docs/ANNOTATE.md, section 4): there is no file,
 * so each comment is sent to the program that started Marq (CODEDECK_SOCKET) as `block_comment`,
 * with the block's Markdown source as `quote`. Marq keeps them only while the window is open. No DOM.
 */
import type { Outgoing } from "@qiew/frame/annotate";
import type { BlockRef } from "@qiew/frame/md-annotate/annotate";
import { annotatableBlocks, blockSource } from "@qiew/frame/md-annotate/annotate";

/** A comment in the window. */
export interface SentComment {
  /** Chosen by Marq; the same id sent again replaces the comment. */
  id: string;
  /** The block in the version shown now (in the one it was written for, if `lost`). */
  block: BlockRef;
  /** Its Markdown source, as sent. */
  quote: string;
  text: string;
  state: "sending" | "sent" | "unsent";
  /** Why the last attempt to send (or to remove) failed. */
  error?: string;
  /** Its block is not to be found in the version shown: dimmed, not placed at a block. */
  lost?: boolean;
}

/** What the frame's `sendComment` makes one line of JSON of. */
export type BlockOutgoing = Outgoing & { action: "block_comment" | "block_comment_remove" };

/** A new id: random, 12 characters. */
export function newId(random: () => number = Math.random): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 12 }, () => alphabet[Math.floor(random() * alphabet.length)]).join("");
}

export const addMessage = (c: SentComment, doc: string | null): BlockOutgoing => ({
  action: "block_comment",
  id: c.id,
  doc: doc ?? undefined,
  line: c.block.line + 1,
  quote: c.quote,
  text: c.text,
});

export const removeMessage = (c: SentComment, doc: string | null): BlockOutgoing => ({ action: "block_comment_remove", id: c.id, doc: doc ?? undefined });

/** The blocks that take a comment here: whole blocks, not the rows and columns of a table. */
export const commentableBlocks = (src: string) => annotatableBlocks(src).filter((b) => b.type !== "tr_open" && b.type !== "column");

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

const pairsOf = (s: string) => {
  const pairs = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) pairs.set(s.slice(i, i + 2), (pairs.get(s.slice(i, i + 2)) ?? 0) + 1);
  return pairs;
};

/** How many letter pairs of `b` are also in `a` (each counted once). */
function common(a: string, b: string): number {
  const pairs = pairsOf(a);
  let n = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const left = pairs.get(b.slice(i, i + 2));
    if (left) {
      n++;
      pairs.set(b.slice(i, i + 2), left - 1);
    }
  }
  return n;
}

/** How alike two texts are, 0 to 1 (Dice coefficient of their letter pairs). */
export function likeness(a: string, b: string): number {
  a = squash(a);
  b = squash(b);
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  return (2 * common(a, b)) / (a.length + b.length - 2);
}

/** How much of `part` is still in `whole`, 0 to 1: a block that grew around what was quoted. */
export function containment(whole: string, part: string): number {
  whole = squash(whole);
  part = squash(part);
  if (part.length < 2) return 0;
  return common(whole, part) / (part.length - 1);
}

/** From this likeness on, a block counts as the same one changed a little. */
export const NEAR = 0.7;
/** A quote at least this long is also found in a block that holds most of it. */
const CONTAINED_FROM = 10;

/**
 * Where the block a comment is on stands in a new version of the document: of the blocks of the
 * same kind the one with the same source, else one whose source goes on from it (the sender is
 * still writing it), else the most alike from `NEAR` on (alike as a whole, or holding most of a
 * quote that is not too short: the block grew); among equals the nearest to where it was.
 * Null if there is none.
 */
export function findBlock(src: string, block: BlockRef, quote: string): BlockRef | null {
  const want = squash(quote);
  let best: { b: BlockRef; score: number; distance: number } | null = null;
  for (const b of commentableBlocks(src)) {
    if (b.type !== block.type) continue;
    const now = squash(blockSource(src, b) ?? "");
    const score =
      now === want
        ? 3
        : want && now.startsWith(want)
          ? 2
          : Math.max(likeness(now, want), want.length >= CONTAINED_FROM ? containment(now, want) - 0.1 : 0);
    if (score < NEAR) continue;
    const distance = Math.abs(b.line - block.line);
    if (!best || score > best.score || (score === best.score && distance < best.distance)) best = { b, score, distance };
  }
  return best?.b ?? null;
}

/** The comments as Markdown, each the block quoted and the comment under it: the way out where nothing receives them. */
export function markdownList(comments: readonly SentComment[]): string {
  return comments
    .map((c) => {
      const quote = c.quote
        .split("\n")
        .map((l) => (l ? `> ${l}` : ">"))
        .join("\n");
      return `${quote}\n\n${c.text.trim()}\n`;
    })
    .join("\n---\n\n");
}
