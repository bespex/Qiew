/*
 * Text → deck: the front matter, then the slides with their directives and columns (KONZEPT.md, 1
 * and 3). The whole text is parsed once by the shared Markdown pipeline and split on the token
 * level, so `---` in code does not count, a setext heading stays a heading and every token keeps
 * its line in the file (for --line and comments). Pure functions, tested in deck.test.ts.
 */
import type { Markdown } from "@qiew/frame/markdown";
import { type Bar, type Meta, parseBar, readFrontMatter } from "./frontmatter";

type Token = ReturnType<Markdown["parse"]>[number];

export type LayoutName = "default" | "title" | "section" | "center" | "columns" | "image-left" | "image-right";
const LAYOUTS = new Set<LayoutName>(["default", "title", "section", "center", "columns", "image-left", "image-right"]);

export interface Layout {
  name: LayoutName;
  /** Widths in percent: of the columns (`columns 40/60`) or of the image (`image-left 45`). */
  split: number[];
}

export interface Slide {
  /** First and last line of the slide in the file, counted from 0 (the separators excluded). */
  start: number;
  end: number;
  layout: Layout;
  /** As written in the slide's layout directive; false when the layout comes from the content. */
  explicit: boolean;
  /** undefined: the presentation's; null: none on this slide. */
  header?: Bar | null;
  footer?: Bar | null;
  /** Directives that were not understood, for a quiet hint in the window. */
  unknown: string[];
  /** The slide's tokens per column (one column but in the layout `columns`). */
  columns: Token[][];
  /** In `image-left`/`image-right`: the first image or diagram, taken out of the text. */
  image: Token[] | null;
  /** The text of the slide's first heading. */
  title: string;
}

export interface Deck {
  meta: Meta;
  slides: Slide[];
}

const DIRECTIVE = /^<!--\s*([a-z][a-z-]*)\s*(?::\s*([\s\S]*?))?\s*-->\s*$/i;
const COLUMN = /^<!--\s*column\s*-->\s*$/i;

/** A comment for the reader (`<!-- @ai: … -->`), as written or as the comment core groups it. */
const isNote = (t: Token) => t.type === "marq_notes" || (t.type === "html_block" && /^<!--\s*@/.test(t.content.trim()));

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

const DEFAULT_SPLIT: Partial<Record<LayoutName, number[]>> = { columns: [50, 50], "image-left": [45], "image-right": [45] };

function parseLayout(value: string): Layout | null {
  const [name, split] = value.trim().split(/\s+/, 2) as [LayoutName, string | undefined];
  if (!LAYOUTS.has(name)) return null;
  const nums = split ? split.split("/").map(Number) : [];
  if (nums.some((n) => !(n > 0 && n < 100))) return null;
  return { name, split: nums.length ? nums : (DEFAULT_SPLIT[name] ?? []) };
}

/** The first image alone in a paragraph, or the first diagram: what `image-*` puts into its column. */
function isPicture(block: Token[]): boolean {
  const first = block[0];
  if (first.type === "fence") return first.info.trim().split(/\s+/)[0].toLowerCase() === "mermaid";
  if (first.type !== "paragraph_open" || block[1]?.type !== "inline") return false;
  const kids = (block[1].children ?? []).filter((c) => !(c.type === "softbreak" || (c.type === "text" && !c.content.trim())));
  return kids.length === 1 && kids[0].type === "image";
}

function headingText(tokens: Token[]): string {
  const i = tokens.findIndex((t) => t.type === "heading_open");
  return i >= 0 ? (tokens[i + 1]?.content ?? "").trim() : "";
}

function makeSlide(tokens: Token[], start: number, end: number): Slide {
  const slide: Slide = { start, end, layout: { name: "default", split: [] }, explicit: false, unknown: [], columns: [], image: null, title: "" };
  const all = blocks(tokens);

  // Directives: comments at the start of the slide, before its first content (notes may stand among them).
  let i = 0;
  for (; i < all.length; i++) {
    const b = all[i];
    if (b.length === 1 && isNote(b[0])) continue;
    if (b.length !== 1 || b[0].type !== "html_block" || COLUMN.test(b[0].content.trim())) break;
    const m = DIRECTIVE.exec(b[0].content.trim());
    if (!m) break;
    const key = m[1].toLowerCase();
    const value = m[2] ?? "";
    if (key === "layout") {
      const layout = parseLayout(value);
      if (layout) {
        slide.layout = layout;
        slide.explicit = true;
      } else slide.unknown.push(`layout: ${value}`);
    } else if (key === "header") slide.header = parseBar(value);
    else if (key === "footer") slide.footer = parseBar(value);
    else slide.unknown.push(value ? `${key}: ${value}` : key);
    all.splice(i--, 1);
  }

  // Without a layout: a slide of headings alone is shown as a title slide.
  const content = all.filter((b) => !(b.length === 1 && isNote(b[0])));
  if (!slide.explicit && content.length && content.every((b) => b[0].type === "heading_open")) {
    slide.layout = { name: "title", split: [] };
  }

  // Columns: `<!-- column -->` starts the next one; outside `columns` the marker is dropped.
  const columns: Token[][] = [[]];
  for (const b of all) {
    if (b.length === 1 && b[0].type === "html_block" && COLUMN.test(b[0].content.trim())) {
      if (slide.layout.name === "columns") columns.push([]);
      continue;
    }
    columns.at(-1)!.push(...b);
  }
  slide.columns = columns;

  // image-left / image-right: the first picture goes into its own column.
  if (slide.layout.name === "image-left" || slide.layout.name === "image-right") {
    const rest = blocks(columns[0]);
    const at = rest.findIndex(isPicture);
    if (at >= 0) {
      slide.image = rest[at];
      rest.splice(at, 1);
      slide.columns = [rest.flat()];
    }
  }
  slide.title = headingText(tokens);
  return slide;
}

/** Splits `text` into the deck. `name` stands in for a missing title. */
export function buildDeck(md: Markdown, text: string, name = ""): Deck {
  const { meta, body } = readFrontMatter(text, name);
  const lines = body.split("\n");
  const tokens = md.parse(body, {});
  const slides: Slide[] = [];
  let cur: Token[] = [];
  let start = 0;
  for (const t of tokens) {
    if (t.type === "hr" && t.level === 0 && t.map && lines[t.map[0]].trim() === "---") {
      slides.push(makeSlide(cur, start, t.map[0] - 1));
      cur = [];
      start = t.map[1];
      continue;
    }
    cur.push(t);
  }
  slides.push(makeSlide(cur, start, lines.length - 1));
  // A file that is all text, or ends with `---`: no empty slides at the ends.
  const filled = slides.filter((s, i) => s.columns.some((c) => c.length) || s.image || (i > 0 && i < slides.length - 1));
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
