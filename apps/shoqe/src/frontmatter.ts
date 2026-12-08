/*
 * The front matter of a presentation: a flat list `key: value` between two `---` lines at the very
 * start of the file (KONZEPT.md, 1). Not full YAML: the format needs neither nesting nor lists.
 * Pure functions, tested in frontmatter.test.ts.
 */

export type Aspect = "16:9" | "16:10" | "4:3";
export const ASPECTS: Record<Aspect, { width: number; height: number }> = {
  "16:9": { width: 1600, height: 900 },
  "16:10": { width: 1440, height: 900 },
  "4:3": { width: 1200, height: 900 },
};

/** Header or footer: left, middle, right. */
export type Bar = [string, string, string];

export interface Meta {
  title: string;
  author: string;
  date: string;
  aspect: Aspect;
  lang: string;
  header: Bar | null;
  footer: Bar | null;
  /** Keys or values Shoqe does not know, for a quiet hint in the window. */
  unknown: string[];
}

const KEYS = new Set(["shoqe", "title", "author", "date", "aspect", "lang", "header", "footer"]);
export const DEFAULT_FOOTER: Bar = ["", "", "{n} / {total}"];

/** Splits a header or footer into its three fields at ` | `; `\|` is a literal bar. */
export function parseBar(text: string): Bar | null {
  const t = text.trim();
  if (!t || t.toLowerCase() === "none") return null;
  // A bar between spaces (or at an end) separates; `\|` and a bar inside a word do not.
  const fields = text.split(/(?<=^|\s)\|(?=\s|$)/).map((f) => f.trim().replace(/\\\|/g, "|"));
  return [fields[0] ?? "", fields[1] ?? "", fields.slice(2).join(" | ")];
}

const unquote = (v: string) => {
  const t = v.trim();
  return t.length >= 2 && (t[0] === '"' || t[0] === "'") && t.at(-1) === t[0] ? t.slice(1, -1) : t;
};

/**
 * Reads the front matter of `text`. `body` is the text with the front matter's lines left empty,
 * so line numbers stay those of the file. `name` stands in for a missing title.
 */
export function readFrontMatter(text: string, name = ""): { meta: Meta; body: string } {
  const meta: Meta = { title: name, author: "", date: "", aspect: "16:9", lang: "", header: null, footer: DEFAULT_FOOTER, unknown: [] };
  const lines = text.split("\n");
  if (lines[0]?.replace(/^﻿/, "").trim() !== "---") return { meta, body: text };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end < 0) return { meta, body: text };

  for (const line of lines.slice(1, end)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const m = /^\s*([A-Za-z][\w-]*)\s*:\s?(.*)$/.exec(line);
    if (!m) {
      meta.unknown.push(line.trim());
      continue;
    }
    const key = m[1].toLowerCase();
    const value = unquote(m[2]);
    if (!KEYS.has(key)) meta.unknown.push(key);
    else if (key === "title" || key === "author" || key === "date" || key === "lang") meta[key] = value;
    else if (key === "aspect") {
      if (value in ASPECTS) meta.aspect = value as Aspect;
      else meta.unknown.push(`aspect: ${value}`);
    } else if (key === "header") meta.header = parseBar(value);
    else if (key === "footer") meta.footer = parseBar(value);
  }
  const body = lines.map((l, i) => (i <= end ? "" : l)).join("\n");
  return { meta, body };
}

/** Fills the placeholders `{title}`, `{author}`, `{date}`, `{n}` and `{total}`; others stay. */
export function fill(text: string, values: { title: string; author: string; date: string; n: number; total: number }): string {
  return text.replace(/\{(title|author|date|n|total)\}/g, (_, k: keyof typeof values) => String(values[k]));
}
