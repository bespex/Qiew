/*
 * Text → deck, in Marp's format (KONZEPT.md, 1 and 3). The whole text is parsed once by the shared
 * Markdown pipeline and split on the token level at every top-level rule, so a rule in code, a list
 * or a quote does not count, a setext heading stays a heading and every token keeps its line in the
 * file (for --line and comments).
 *
 * Directives are HTML comments `<!-- key: value -->` anywhere in a slide, or the front matter. As in
 * Marp a directive holds for its slide and all that follow; with `_` (`_class`) for its slide only.
 * Every other comment is a speaker note, except comments for the reader (`<!-- @ai: … -->`) and the
 * column break `<!-- column -->`. Pure functions, tested in deck.test.ts.
 */
import type { Markdown } from "@qiew/frame/markdown";
import { type Directive, type Meta, LOCAL, applyGlobal, isDirective, parsePairs, readFrontMatter } from "./frontmatter";

export type Token = ReturnType<Markdown["parse"]>[number];

export type Paginate = "true" | "false" | "hold" | "skip";

/** The slide directives in force on a slide (Marp's local directives), keys in lower case. */
export interface Look {
  paginate: Paginate;
  header: string;
  footer: string;
  class: string;
  backgroundcolor: string;
  color: string;
  backgroundimage: string;
  backgroundposition: string;
  backgroundrepeat: string;
  backgroundsize: string;
}

const NO_LOOK: Look = {
  paginate: "false",
  header: "",
  footer: "",
  class: "",
  backgroundcolor: "",
  color: "",
  backgroundimage: "",
  backgroundposition: "",
  backgroundrepeat: "",
  backgroundsize: "",
};

/** A background picture: `![bg](…)` or `backgroundImage: url(…)`. */
export interface Picture {
  src: string;
  alt: string;
  /** CSS background size: `cover`, `contain`, `auto` or a percentage. */
  size: string;
}

/** A picture at one side, over the full height: `![bg left:40%](…)`. */
export interface SidePicture extends Picture {
  side: "left" | "right";
  /** Its width, in percent of the slide. */
  width: number;
}

export type Kind = "default" | "title" | "lead" | "section";

export interface Slide {
  /** First and last line of the slide in the file, counted from 0 (the separators excluded). */
  start: number;
  end: number;
  look: Look;
  /** `section` and `lead` from the class; a slide of headings alone is a `title`. */
  kind: Kind;
  /** Class `invert`: the slide in the counterpart of the colour scheme. */
  invert: boolean;
  /** Class `columns`: the widths of the columns (as flex factors); empty without it. */
  split: number[];
  /** The page number shown, or null (`paginate`). */
  page: number | null;
  background: Picture | null;
  side: SidePicture | null;
  /** Speaker notes: the comments that are not directives. */
  notes: string[];
  /** Directive values that were not understood, for a quiet hint in the window. */
  invalid: string[];
  /** The slide's tokens per column (one column but with the class `columns`). */
  columns: Token[][];
  /** The text of the slide's first heading. */
  title: string;
}

export interface Deck {
  meta: Meta;
  slides: Slide[];
}

const COMMENT = /^<!--([\s\S]*?)-->\s*$/;
const isColumn = (inner: string) => inner.trim().toLowerCase() === "column";

/** A comment for the reader (`<!-- @ai: … -->`), as written or as the comment core groups it. */
const isReaderNote = (t: Token) => t.type === "marq_notes" || (t.type === "html_block" && /^<!--\s*@/.test(t.content.trim()));

/** The top-level blocks of `tokens`: each from its opening token to its closing one. */
function blocks(tokens: Token[]): Token[][] {
  const out: Token[][] = [];
  let depth = 0;
  let cur: Token[] = [];
  for (const t of tokens) {
    cur.push(t);
    depth += t.nesting;
    if (depth === 0) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** A value that may go into a style attribute: no way out of the declaration. */
export const safeCss = (v: string) => v.length < 400 && !/[;{}<>\\]|expression\s*\(|javascript:|@import/i.test(v);

const LENGTH = /^\d+(\.\d+)?(px|em|rem|%|cm|mm|in|pt)?$/;
const FILTERS = /^(blur|brightness|contrast|drop-shadow|grayscale|hue-rotate|invert|opacity|saturate|sepia)(:.*)?$/i;

interface ImageInfo {
  bg: boolean;
  side: "left" | "right" | null;
  width: number;
  size: string;
  style: string;
  alt: string;
}

/** Reads Marp's keywords in the alt text of an image: `bg`, `left:40%`, `contain`, `w:300px`, filters. */
export function readImageAlt(alt: string): ImageInfo {
  const words = alt.split(/\s+/).filter(Boolean);
  const info: ImageInfo = { bg: words.some((w) => w.toLowerCase() === "bg"), side: null, width: 50, size: "cover", style: "", alt: "" };
  const rest: string[] = [];
  const styles: string[] = [];
  for (const w of words) {
    const lw = w.toLowerCase();
    const side = /^(left|right)(?::(\d+(?:\.\d+)?)%)?$/.exec(lw);
    const dim = /^(w|width|h|height):(.+)$/.exec(lw);
    if (lw === "bg" || FILTERS.test(lw)) continue;
    if (dim && LENGTH.test(dim[2])) {
      const v = /^\d+(\.\d+)?$/.test(dim[2]) ? `${dim[2]}px` : dim[2];
      styles.push(`${dim[1].startsWith("w") ? "width" : "height"}: ${v}`);
    } else if (info.bg && side) {
      info.side = side[1] as "left" | "right";
      if (side[2]) info.width = Math.min(90, Math.max(10, Number(side[2])));
    } else if (info.bg && /^(cover|contain|fit|auto|\d+(\.\d+)?%)$/.test(lw)) info.size = lw === "fit" ? "contain" : lw;
    else if (info.bg && lw === "vertical") continue;
    else rest.push(w);
  }
  info.style = styles.join("; ");
  info.alt = rest.join(" ");
  return info;
}

/** Sets an image token's alt text (markdown-it renders it from the children). */
function setAlt(img: Token, alt: string) {
  const Text = img.constructor as new (type: string, tag: string, nesting: number) => Token;
  const text = new Text("text", "", 0);
  text.content = alt;
  img.children = alt ? [text] : [];
  img.content = alt;
}

/**
 * Applies the size keywords of the images among `children` (inline tokens) and takes the
 * backgrounds out: they are returned, in order.
 */
export function takeImages(children: Token[]): { kept: Token[]; backgrounds: (Picture | SidePicture)[] } {
  const kept: Token[] = [];
  const backgrounds: (Picture | SidePicture)[] = [];
  for (const c of children) {
    if (c.type !== "image") {
      kept.push(c);
      continue;
    }
    const info = readImageAlt(c.content);
    const src = String(c.attrGet("src") ?? "");
    if (info.bg) {
      backgrounds.push(info.side ? { src, alt: info.alt, size: info.size, side: info.side, width: info.width } : { src, alt: info.alt, size: info.size });
      continue;
    }
    if (info.style) c.attrSet("style", info.style);
    setAlt(c, info.alt);
    kept.push(c);
  }
  return { kept, backgrounds };
}

const blank = (t: Token) => t.type === "softbreak" || t.type === "hardbreak" || (t.type === "text" && !t.content.trim());

function headingText(tokens: Token[]): string {
  const i = tokens.findIndex((t) => t.type === "heading_open");
  return i >= 0 ? (tokens[i + 1]?.content ?? "").trim() : "";
}

/** One slide's tokens, sorted: directives, notes, columns, pictures. */
interface Raw {
  start: number;
  end: number;
  tokens: Token[];
}

function checkLocal(key: string, value: string): boolean {
  if (key === "paginate") return ["true", "false", "hold", "skip"].includes(value);
  if (key === "header" || key === "footer" || key === "class") return true;
  return value === "" || safeCss(value);
}

/** Splits `text` into the deck. `name` stands in for a missing title. */
export function buildDeck(md: Markdown, text: string, name = ""): Deck {
  const { meta, directives: fromFrontMatter, body } = readFrontMatter(text, name);
  const lines = body.split("\n");
  const tokens = md.parse(body, {});

  const raws: Raw[] = [];
  let cur: Token[] = [];
  let start = 0;
  for (const t of tokens) {
    if (t.type === "hr" && t.level === 0 && t.map) {
      raws.push({ start, end: t.map[0] - 1, tokens: cur });
      cur = [];
      start = t.map[1];
      continue;
    }
    cur.push(t);
  }
  raws.push({ start, end: lines.length - 1, tokens: cur });

  let local: Look = { ...NO_LOOK };
  let counter = 0;
  const slides: Slide[] = raws.map((raw, i) => {
    const slide: Slide = {
      start: raw.start,
      end: raw.end,
      look: local,
      kind: "default",
      invert: false,
      split: [],
      page: null,
      background: null,
      side: null,
      notes: [],
      invalid: [],
      columns: [],
      title: headingText(raw.tokens),
    };
    const spot: Partial<Look> = {};
    const apply = ([key, value]: Directive) => {
      if (applyGlobal(meta, key, value)) return;
      const once = key.startsWith("_");
      const k = key.replace(/^_/, "").toLowerCase() as keyof Look;
      if (!LOCAL.has(k)) return;
      const v = k === "paginate" ? value.toLowerCase() : value;
      if (!checkLocal(k, v)) {
        slide.invalid.push(`${key}: ${value}`);
        return;
      }
      if (once) (spot as Record<string, string>)[k] = v;
      else local = { ...local, [k]: v };
    };
    if (i === 0) fromFrontMatter.forEach(apply);

    // Comments: directives are applied and taken out, other comments become notes.
    const columns: Token[][] = [[]];
    const pictures: (Picture | SidePicture)[] = [];
    for (const b of blocks(raw.tokens)) {
      const comment = b.length === 1 && b[0].type === "html_block" && !isReaderNote(b[0]) ? COMMENT.exec(b[0].content.trim()) : null;
      if (comment) {
        const inner = comment[1];
        if (isColumn(inner)) columns.push([]);
        else {
          const pairs = parsePairs(inner);
          if (pairs?.length && pairs.some(([k]) => isDirective(k))) pairs.forEach(apply);
          else if (inner.trim()) slide.notes.push(inner.trim());
        }
        continue;
      }
      // Images anywhere in the block get their sizes; backgrounds leave the text, and a paragraph
      // left empty goes with them.
      for (const t of b) {
        if (t.type !== "inline" || !t.children?.some((c) => c.type === "image")) continue;
        const { kept, backgrounds } = takeImages(t.children);
        pictures.push(...backgrounds);
        t.children = kept;
      }
      if (b[0].type === "paragraph_open" && b[1]?.type === "inline" && !b[1].children?.some((c) => !blank(c))) continue;
      columns.at(-1)!.push(...b);
    }
    slide.look = { ...local, ...spot };

    // backgroundImage: url(…) is a background picture like ![bg]; gradients stay CSS.
    const url = /^url\(\s*["']?([^"')]+)["']?\s*\)$/.exec(slide.look.backgroundimage.trim());
    if (url) pictures.push({ src: url[1], alt: "", size: slide.look.backgroundsize || "cover" });
    slide.background = pictures.find((p): p is Picture => !("side" in p)) ?? null;
    slide.side = pictures.find((p): p is SidePicture => "side" in p) ?? null;

    const classes = slide.look.class.toLowerCase().split(/\s+/).filter(Boolean);
    slide.invert = classes.includes("invert");
    const content = columns.flat().filter((t) => !isReaderNote(t));
    if (classes.includes("section")) slide.kind = "section";
    else if (classes.includes("lead")) slide.kind = "lead";
    else if (content.length && blocks(content).every((b) => b[0].type === "heading_open")) slide.kind = "title";

    const at = classes.indexOf("columns");
    if (at >= 0) {
      const widths = /^\d+(\/\d+)+$/.test(classes[at + 1] ?? "") ? classes[at + 1].split("/").map(Number) : [];
      slide.split = widths.length === columns.length && widths.every((w) => w > 0) ? widths : columns.map(() => 1);
      slide.columns = columns;
    } else slide.columns = [columns.flat()];

    const p = slide.look.paginate;
    if (p === "true" || p === "false") counter++;
    slide.page = p === "true" || p === "hold" ? counter : null;
    return slide;
  });

  // A file that is all text, or ends with a rule: no empty slides at the ends.
  const filled = slides.filter((s, i) => s.columns.some((c) => c.length) || s.background || s.side || (i > 0 && i < slides.length - 1));
  return { meta, slides: filled.length ? filled : slides.slice(0, 1) };
}

/** The slide that holds line `line` of the file (counted from 0). */
export function slideAt(deck: Deck, line: number): number {
  let hit = 0;
  deck.slides.forEach((s, i) => {
    if (s.start <= line) hit = i;
  });
  return hit;
}
