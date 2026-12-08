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
    const pad = 24;
    const w = Math.max(1, stage.clientWidth - 2 * pad);
    const h = Math.max(1, stage.clientHeight - 2 * pad);
    const s = Math.min(w / size.width, h / size.height);
    deck.style.width = `${size.width}px`;
    deck.style.height = `${size.height}px`;
    deck.style.setProperty("--scale", String(s));
    deck.style.transform = `translate(${(stage.clientWidth - size.width * s) / 2}px, ${(stage.clientHeight - size.height * s) / 2}px) scale(${s})`;
  }
  new ResizeObserver(layout).observe(stage);

  function fitOne(slide: HTMLElement) {
    const boxes = [...slide.querySelectorAll(".slide-body, .slide-body .col, .slide-body .slide-text")];
    let f = 1;
    slide.style.fontSize = `${BASE_FONT}px`;
    while (boxes.some(over) && f > MIN_FIT + 1e-9) {
      f = Math.max(MIN_FIT, f - STEP);
      slide.style.fontSize = `${BASE_FONT * f}px`;
    }
    slide.classList.toggle("overflow", boxes.some(over));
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
      for (const s of only ? [only] : slides()) fitOne(s);
      onFit();
    },
    overflows(i) {
      return slides()[i]?.classList.contains("overflow") ?? false;
    },
  };
}
