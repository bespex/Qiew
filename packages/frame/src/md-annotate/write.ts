/*
 * Writing a comment into the file shown – only for a file opened with --annotate (the backend checks
 * that again, Z7). Each change is made on the file as it is now, not on the text rendered a while
 * ago: read it afresh, find the block or comment again (Z6), change, and save only if the file still
 * is what the change was made from. If it changed in between (an editor saved), try once more.
 */
import { invoke } from "@tauri-apps/api/core";
import {
  AnnotateError,
  deleteComment,
  editComment,
  insertComment,
  relocateBlock,
  relocateComment,
  setDone,
  type At,
  type BlockRef,
  type CommentType,
} from "./annotate";

/** A change of the file as it is now; throws AnnotateError if it cannot be made safely. */
type Change = (now: string) => string;

/** The backend's answer when the file changed between reading and saving (crates/frame/src/write.rs). */
const CHANGED = "geändert";

/** Makes `change` on the file at `path` and saves it. Returns the new text. */
async function write(path: string, change: Change): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const now = await invoke<string>("read_document", { path });
    const next = change(now);
    if (next === now) return now;
    try {
      await invoke("save_annotated", { path, base: now, content: next });
      return next;
    } catch (err) {
      if (attempt === 0 && String(err).includes(CHANGED)) continue;
      throw err;
    }
  }
}

const lost = () => new AnnotateError("Die Stelle ist in der Datei nicht mehr eindeutig zu finden; nichts geschrieben");

function block(seen: string, now: string, b: BlockRef): BlockRef {
  return relocateBlock(seen, now, b) ?? (() => { throw lost(); })();
}

function comment(seen: string, now: string, at: At): At {
  return relocateComment(seen, now, at) ?? (() => { throw lost(); })();
}

/*
 * The changes. `seen` is the text the page was rendered from; block and comment refer to it.
 */

export const addComment = (path: string, seen: string, b: BlockRef, type: CommentType, text: string) =>
  write(path, (now) => insertComment(now, block(seen, now, b), type, text));

export const changeComment = (path: string, seen: string, at: At, text: string) =>
  write(path, (now) => editComment(now, comment(seen, now, at), text));

export const tickComment = (path: string, seen: string, at: At, done: boolean) =>
  write(path, (now) => setDone(now, comment(seen, now, at), done));

export const removeComment = (path: string, seen: string, at: At) =>
  write(path, (now) => deleteComment(now, comment(seen, now, at)));
