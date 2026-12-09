/**
 * "Reload" in every viewer: the page is loaded anew, as if the window had been closed and opened
 * again, and shows the same file at the same place. The live reload follows the file itself only;
 * what it shows besides (an image of a Markdown page, a page Hyqe loads) may change unseen, and an
 * image at the same address may come from the web view's cache. Reloading by hand covers all of
 * it without more machinery (user, 2026-12-09). The backend's `initial_file` gives the file shown.
 */
import { convertFileSrc } from "@tauri-apps/api/core";
import { docScrollTop, setDocScrollTop } from "./scroll";

/** One mark per loading of the page: see `assetSrc`. */
const LOADED = Date.now().toString(36);

/**
 * The address of a local file the page shows (an image), as the web view loads it. The web view
 * keeps what it loaded by address, even across a reload of the page; a mark of this loading makes
 * "Reload" fetch the file again, while a live reload within the page keeps the same address and
 * shows the image without flicker. The backend serves the path and ignores the mark.
 */
export const assetSrc = (file: string) => `${convertFileSrc(file)}?v=${LOADED}`;

const KEY = "qiew-reload-scroll";

/** Loads the page anew; the scroll position comes back with `restoreAfterReload`. */
export function reloadDocument() {
  try {
    sessionStorage.setItem(KEY, String(docScrollTop()));
  } catch {
    // No session storage: reload anyway, at the top
  }
  location.reload();
}

/**
 * After the first file is shown: the place a reload left, if this start is one. Images and diagrams
 * may still change the height, so the place is set again once the images are in (at most a second).
 */
export async function restoreAfterReload() {
  let saved: string | null = null;
  try {
    saved = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
  const y = Number(saved);
  if (saved === null || !Number.isFinite(y)) return;
  setDocScrollTop(y);
  const pending = [...document.images].filter((img) => !img.complete);
  if (!pending.length) return;
  const settled = (img: HTMLImageElement) =>
    new Promise((done) => {
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    });
  const loaded = Promise.all(pending.map(settled));
  await Promise.race([loaded, new Promise((done) => setTimeout(done, 1000))]);
  setDocScrollTop(y);
}
