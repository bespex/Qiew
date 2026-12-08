/*
 * Presenting (KONZEPT.md, 2 and 3): full screen with F5 or F11, a black screen with B or `.` (the
 * keys presenters send), in full screen the mouse wheel and a click on the slide go on, the pointer
 * hides after two seconds without moving, and the screensaver waits. Hints for the author (marks
 * of comments, overflow, the diagram button) are never seen in full screen (styles.css,
 * `body.playing`). Esc first ends the black screen, then full screen, only then the window closes.
 */
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { combos, matches, withKey } from "@qiew/frame/keys";

const HIDE_POINTER_MS = 2000;
/** Wheel events closer together than this belong to one turn (a touchpad sends many). */
const WHEEL_PAUSE_MS = 250;

export interface Play {
  /** In full screen. */
  playing(): boolean;
  /** Ends the black screen; true if it was black (the key that did so does nothing else). */
  unblack(): boolean;
}

export interface PlayHost {
  /** Whether a presentation is open. */
  shown(): boolean;
  /** Goes `by` slides on. */
  step(by: number): void;
  /** Whether a key is being typed into a field or a comment card (it is not for us). */
  typing(): boolean;
}

export function initPlay(host: PlayHost): Play {
  const win = getCurrentWindow();
  const body = document.body;
  const black = document.createElement("div");
  black.id = "black";
  black.hidden = true;
  body.append(black);

  const playing = () => body.classList.contains("playing");

  function setBlack(on: boolean) {
    black.hidden = !on;
  }
  function unblack() {
    if (black.hidden) return false;
    setBlack(false);
    return true;
  }

  /** What the window looks like follows the window, also when the window manager changes it. */
  async function sync() {
    const full = await win.isFullscreen().catch(() => false);
    if (full === playing()) return;
    body.classList.toggle("playing", full);
    if (!full) {
      setBlack(false);
      body.classList.remove("idle");
    } else pointerMoved();
    invoke("keep_screen_on", { on: full }).catch((err) => console.warn(err));
  }

  async function toggleFullscreen() {
    if (!host.shown() && !playing()) return;
    await win.setFullscreen(!playing()).catch((err) => console.error(err));
    await sync();
  }
  void win.onResized(() => void sync());

  const btn = document.getElementById("fullscreen-btn");
  if (btn) {
    btn.title = withKey("Full Screen", "fullscreen");
    btn.addEventListener("click", () => void toggleFullscreen());
  }

  document.addEventListener("keydown", (e) => {
    if (host.typing()) return;
    if (combos("fullscreen").some((c) => matches(e, c))) {
      e.preventDefault();
      void toggleFullscreen();
    } else if (host.shown() && combos("blackout").some((c) => matches(e, c))) {
      e.preventDefault();
      setBlack(black.hidden !== false);
    } else if (e.key === "Escape" && !e.defaultPrevented && (!black.hidden || playing())) {
      // Before the window closes on Esc (frame: close.ts, on the window, after this)
      e.preventDefault();
      if (!unblack()) void toggleFullscreen();
    }
  });

  // The pointer goes after a while without moving, and comes back with it.
  let hideTimer: number | undefined;
  function pointerMoved() {
    body.classList.remove("idle");
    clearTimeout(hideTimer);
    if (playing()) hideTimer = window.setTimeout(() => body.classList.add("idle"), HIDE_POINTER_MS);
  }
  document.addEventListener("mousemove", pointerMoved, { passive: true });

  // Wheel and click go on, only in full screen (in the window they would get in the way).
  let lastWheel = 0;
  document.addEventListener(
    "wheel",
    (e) => {
      if (!playing() || !e.deltaY) return;
      const now = e.timeStamp;
      const fresh = now - lastWheel > WHEEL_PAUSE_MS;
      lastWheel = now;
      if (fresh && !unblack()) host.step(Math.sign(e.deltaY));
    },
    { passive: true },
  );
  document.addEventListener("click", (e) => {
    if (e.button !== 0 || unblack() || !playing()) return;
    if ((e.target as Element).closest("a, button, input, textarea, select")) return;
    host.step(1);
  });

  return { playing, unblack };
}
