/*
 * The front matter of a presentation and the values of directives, as in Marp (KONZEPT.md, 1): a
 * flat list `key: value` between two `---` lines at the very start of the file. Not full YAML:
 * presentations use neither nesting nor lists. Pure functions, tested in frontmatter.test.ts.
 */

export type Size = "16:9" | "4:3" | "16:10";
/** The logical size of a slide, Marp's (16:10 is Shoqe's own). */
export const SIZES: Record<Size, { width: number; height: number }> = {
  "16:9": { width: 1280, height: 720 },
  "4:3": { width: 960, height: 720 },
  "16:10": { width: 1280, height: 800 },
};

/** Shoqe's own looks; any other theme name is passed over. */
export type Theme = "shoqe" | "shoqe-line" | "plain";
const THEMES = new Set<Theme>(["shoqe", "shoqe-line", "plain"]);

export interface Meta {
  title: string;
  author: string;
  date: string;
  size: Size;
  lang: string;
  theme: Theme;
  /** Values Shoqe cannot use, for a quiet hint in the window. */
  invalid: string[];
}

/** A directive as written: its key (with `_` for one slide only) and its value. */
export type Directive = [key: string, value: string];

/** Directives that are about the whole presentation (Marp: global directives, plus our metadata). */
export const GLOBAL = new Set(["marp", "theme", "size", "lang", "title", "author", "date", "headingdivider", "style", "math", "description", "url", "image"]);
/** Directives that are about slides (Marp: local directives); `_key` is for one slide only. */
export const LOCAL = new Set([
  "paginate",
  "header",
  "footer",
  "class",
  "backgroundcolor",
  "backgroundimage",
  "backgroundposition",
  "backgroundrepeat",
  "backgroundsize",
  "color",
]);

/** Whether `key` (as written, any case) is a directive Shoqe knows. */
export function isDirective(key: string): boolean {
  const k = key.toLowerCase();
  return GLOBAL.has(k) || LOCAL.has(k.replace(/^_/, ""));
}

export const unquote = (v: string) => {
  const t = v.trim();
  return t.length >= 2 && (t[0] === '"' || t[0] === "'") && t.at(-1) === t[0] ? t.slice(1, -1) : t;
};

/** `key: value` lines; null when a line is something else. Empty lines and `#` comments are skipped. */
export function parsePairs(text: string): Directive[] | null {
  const out: Directive[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const m = /^\s*(_?[A-Za-z][\w-]*)\s*:(?:\s+(.*)|\s*)$/.exec(line);
    if (!m) return null;
    out.push([m[1], unquote(m[2] ?? "")]);
  }
  return out;
}

/** Sets a global directive on `meta`. Returns false for a key that is not global. */
export function applyGlobal(meta: Meta, key: string, value: string): boolean {
  const k = key.toLowerCase();
  if (!GLOBAL.has(k)) return false;
  if (k === "title" || k === "author" || k === "date" || k === "lang") meta[k] = value;
  else if (k === "size") {
    if (value in SIZES) meta.size = value as Size;
    else meta.invalid.push(`size: ${value}`);
  } else if (k === "theme") meta.theme = THEMES.has(value as Theme) ? (value as Theme) : "shoqe";
  return true;
}

/**
 * Reads the front matter of `text`. `body` is the text with the front matter's lines left empty,
 * so line numbers stay those of the file. `directives` are the slide directives found there: they
 * count as written at the start of the first slide. `name` stands in for a missing title.
 */
export function readFrontMatter(text: string, name = ""): { meta: Meta; directives: Directive[]; body: string } {
  const meta: Meta = { title: name, author: "", date: "", size: "16:9", lang: "", theme: "shoqe", invalid: [] };
  const directives: Directive[] = [];
  const lines = text.split("\n");
  if (lines[0]?.replace(/^﻿/, "").trim() !== "---") return { meta, directives, body: text };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end < 0) return { meta, directives, body: text };

  for (const line of lines.slice(1, end)) {
    const pair = parsePairs(line)?.[0];
    if (!pair) continue; // nested YAML and other keys: passed over, like Marp does
    if (!applyGlobal(meta, ...pair) && isDirective(pair[0])) directives.push(pair);
  }
  const body = lines.map((l, i) => (i <= end ? "" : l)).join("\n");
  return { meta, directives, body };
}
