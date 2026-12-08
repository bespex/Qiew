/*
 * The stage: every slide has a fixed logical size (Marp's: 1280 × 720 at 16:9) and everything in it is set
 * in those pixels, so a slide looks the same on every screen and projector, only larger or smaller
 * (KONZEPT.md, 3). The deck is scaled to the room it has, centred, with a margin in the background
 * colour. One slide is shown; the others stay laid out (hidden), so they can be measured.
 *
 * Overflow: if a slide's content does not fit, its type is made smaller step by step, down to 70 %.
 * If that is not enough, the rest is cut off and the slide is marked, so the author notices while
 * writing, not while presenting.
 */
import { SIZES, type Size } from "./frontmatter";

const MIN_FIT = 0.7;
const STEP = 0.05;
const BASE_FONT = 28; // px on the slide

export interface Stage {
  /** Sets the slides' size and lays the deck out anew. */
  setSize(size: Size): void;
  /** Shows slide `i`. */
  show(i: number): void;
  /** Fits the type of every slide (or of one) into its room; returns the slides that overflow. */
  fit(only?: HTMLElement): void;
  /** Whether slide `i` overflows even at the smallest type. */
  overflows(i: number): boolean;
}

/** Whether `el` holds more than it shows. */
const over = (el: Element) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;

export function createStage(stage: HTMLElement, deck: HTMLElement, onFit: () => void): Stage {
  let size = SIZES["16:9"];
  const slides = () => [...deck.querySelectorAll<HTMLElement>(":scope > .slide")];

  function layout() {
    // In full screen the slide takes the whole screen (play.ts); in the window it has a margin
    const pad = document.body.classList.contains("playing") ? 0 : 24;
    const w = Math.max(1, stage.clientWidth - 2 * pad);
    const h = Math.max(1, stage.clientHeight - 2 * pad);
    const s = Math.min(w / size.width, h / size.height);
    deck.style.width = `${size.width}px`;
    deck.style.height = `${size.height}px`;
    deck.style.setProperty("--scale", String(s));
    deck.style.transform = `translate(${(stage.clientWidth - size.width * s) / 2}px, ${(stage.clientHeight - size.height * s) / 2}px) scale(${s})`;
  }
  new ResizeObserver(layout).observe(stage);

  /**
   * Fits all `list` together, in rounds: first every slide is measured, then every one that does not
   * fit gets a smaller type. So the browser lays the deck out once per round, not once per step of
   * every slide (reading after each change would force that).
   */
  function fitAll(list: HTMLElement[]) {
    const items = list.map((slide) => ({
      slide,
      boxes: [...slide.querySelectorAll(".slide-body, .slide-body .col, .slide-body .slide-text")],
      f: 1,
    }));
    for (const it of items) it.slide.style.fontSize = `${BASE_FONT}px`;
    let open = items;
    while (open.length) {
      const tooBig = open.filter((it) => it.boxes.some(over));
      for (const it of open) it.slide.classList.toggle("overflow", tooBig.includes(it) && it.f <= MIN_FIT + 1e-9);
      open = tooBig.filter((it) => it.f > MIN_FIT + 1e-9);
      for (const it of open) {
        it.f = Math.max(MIN_FIT, it.f - STEP);
        it.slide.style.fontSize = `${BASE_FONT * it.f}px`;
      }
    }
  }

  return {
    setSize(name) {
      size = SIZES[name];
      layout();
    },
    show(i) {
      slides().forEach((s, n) => s.classList.toggle("current", n === i));
    },
    fit(only) {
      fitAll(only ? [only] : slides());
      onFit();
    },
    overflows(i) {
      return slides()[i]?.classList.contains("overflow") ?? false;
    },
  };
}
