/*
 * The promises of annotate.ts (apps/marq/KOMMENTARE.md, "Zusicherungen"). Every test file is tried in
 * several forms: as written, with CRLF, with a BOM, and without the last line ending (Z8).
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AnnotateError,
  annotatableBlocks,
  atOf,
  deleteComment,
  editComment,
  insertComment,
  readComments,
  relocateBlock,
  relocateComment,
  sameRendering,
  setDone,
} from "./annotate";

const DIR = new URL("../../test/md-annotate/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".md"));
const read = (f: string) => readFileSync(new URL(f, DIR), "utf8");

const forms: Record<string, (s: string) => string> = {
  lf: (s) => s,
  crlf: (s) => s.replace(/\n/g, "\r\n"),
  bom: (s) => "﻿" + s,
  "no final newline": (s) => s.replace(/\n$/, ""),
};

const TEXTS = [
  "Diesen Absatz kürzen.",
  "Pfeil --> im Text und -- doppelt",
  "Erste Zeile\nZweite Zeile\n\nnach Leerzeile",
  "Umlaute äöüß und Zeichen <b>&amp;</b> *nicht fett*",
  "lang ".repeat(200).trim(),
];

/** The lines with a known comment, and the blank lines, removed (Z4). */
function withoutComments(src: string): string[] {
  const out: string[] = [];
  let inComment = false;
  for (const line of src.replace(/^﻿/, "").split(/\r\n|\r|\n/)) {
    if (!inComment && /<!--[ \t]*@(ai|me|you)\b/.test(line)) {
      inComment = !line.includes("-->");
      continue;
    }
    if (inComment) {
      inComment = !line.includes("-->");
      continue;
    }
    if (/^[ \t>]*$/.test(line)) continue;
    out.push(line);
  }
  return out;
}

/** List markers that moved to or from a comment leave spaces of the same width (Z4). */
function unmarked(s: string): string {
  for (let prev = ""; prev !== s; ) {
    prev = s;
    s = s.replace(/^([ >]*)([-*+]|\d{1,9}[.)])( +)/, (_, p, m, sp) => p + " ".repeat(m.length + sp.length));
  }
  return s;
}

/** Z4: apart from comment lines and blank lines, every line is still there and unchanged. */
function expectOnlyCommentsChanged(before: string, after: string) {
  const a = withoutComments(before);
  const b = withoutComments(after);
  expect(b.length).toBe(a.length);
  a.forEach((line, i) => {
    if (b[i] !== line) expect(unmarked(b[i])).toBe(unmarked(line));
  });
}

/** Lines with foreign comments, in order (Z5). */
const foreignLines = (src: string) =>
  src.split(/\r\n|\r|\n/).filter((l) => l.includes("<!--") && !/<!--[ \t]*@(ai|me|you)(?=[\s:#[]|-->)/.test(l));

for (const file of files) {
  for (const [form, make] of Object.entries(forms)) {
    describe(`${file} (${form})`, () => {
      const src = make(read(file));
      const blocks = annotatableBlocks(src);

      it("has blocks to comment", () => expect(blocks.length).toBeGreaterThan(0));

      it.each(blocks.map((b) => [`${b.type} at line ${b.line + 1}`, b] as const))("%s", (_, block) => {
        for (const text of ["Neuer Testkommentar.", "Neuer Testkommentar\nüber zwei Zeilen"]) {
          // Z1: the page looks the same (insertComment checks it, and so do we).
          const added = insertComment(src, block, "ai", text);
          expect(added).not.toBe(src);
          expect(sameRendering(src, added)).toBe(true);

          // The new comment is there, belongs to the block, and is the last one before it.
          // A table cell holds one line only
          const written = block.type === "tr_open" || block.type === "column" ? text.replace("\n", " ") : text;
          const mine = readComments(added).filter((c) => c.text === written);
          expect(mine).toHaveLength(1);
          expect(readComments(added)).toHaveLength(readComments(src).length + 1);
          const c = mine[0];
          expect(c.type).toBe("ai");
          expect(c.status).toBeNull();
          expect(c.target).not.toBeNull();

          // Z4, Z5, Z8; in a table cell nothing but the comment itself is new
          const cell = c.nth !== undefined;
          const onlyComments = (changed: string) =>
            cell ? expect(changed.replace(/<!-- @ai[^\n]*?-->/, "")).toBe(src) : expectOnlyCommentsChanged(src, changed);
          onlyComments(added);
          expect(foreignLines(added)).toEqual(foreignLines(src));
          if (form === "crlf") expect(added.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
          if (form === "bom") expect(added.startsWith("﻿")).toBe(true);
          expect(/\n$/.test(added)).toBe(/\n$/.test(src));

          // Z3: tick and reopen give back the same bytes.
          const done = setDone(added, atOf(c), true);
          expect(readComments(done).find((x) => x.line === c.line && x.nth === c.nth)?.status).toBe("erledigt");
          onlyComments(done);
          expect(setDone(done, atOf(c), false)).toBe(added);

          // Z2: add and delete give back the same bytes.
          expect(deleteComment(added, atOf(c))).toBe(src);
        }
      });

      it("deletes, ticks and edits the comments it has without touching anything else", () => {
        for (const c of readComments(src)) {
          for (const result of [deleteComment(src, c.line), setDone(src, c.line, c.status === null), editComment(src, c.line, TEXTS[1])]) {
            expect(sameRendering(src, result)).toBe(true);
            expectOnlyCommentsChanged(src, result);
            expect(foreignLines(result)).toEqual(foreignLines(src));
          }
          expect(setDone(setDone(src, c.line, c.status === null), c.line, c.status !== null)).toBe(
            c.head.includes("#") && c.status === null ? setDone(setDone(src, c.line, true), c.line, false) : src,
          );
        }
      });
    });
  }
}

describe("comment texts", () => {
  const src = "# T\n\nAbsatz.\n";
  const block = { line: 2, type: "paragraph_open" };

  it.each(TEXTS)("keeps %s", (text) => {
    const added = insertComment(src, block, "me", text);
    const [c] = readComments(added);
    expect(c.type).toBe("me");
    expect(c.text).toBe(
      text
        .replace(/--(!?)>/g, "--$1 >")
        .split("\n")
        .filter((s) => s.trim())
        .join("\n"),
    );
    expect(deleteComment(added, c.line)).toBe(src);
  });

  it("writes the exact form", () => {
    expect(insertComment(src, block, "ai", "kürzen")).toBe("# T\n\n<!-- @ai: kürzen -->\n\nAbsatz.\n");
    expect(insertComment(src, block, "you", "a\nb")).toBe("# T\n\n<!-- @you: a\n     b -->\n\nAbsatz.\n");
  });

  it("puts a new comment after the ones there", () => {
    let s = insertComment(src, block, "ai", "eins");
    s = insertComment(s, { line: 4, type: "paragraph_open" }, "me", "zwei");
    expect(s).toBe("# T\n\n<!-- @ai: eins -->\n\n<!-- @me: zwei -->\n\nAbsatz.\n");
    expect(readComments(s).map((c) => [c.text, c.target?.line])).toEqual([
      ["eins", 6],
      ["zwei", 6],
    ]);
    expect(deleteComment(s, 2)).toBe("# T\n\n<!-- @me: zwei -->\n\nAbsatz.\n");
  });

  it("puts a comment for a list item into the item", () => {
    const list = "- eins\n- zwei\n";
    const s = insertComment(list, { line: 1, type: "list_item_open" }, "ai", "x");
    expect(s).toBe("- eins\n- <!-- @ai: x -->\n  zwei\n");
    const t = insertComment(s, { line: 1, type: "list_item_open" }, "me", "y");
    expect(t).toBe("- eins\n- <!-- @ai: x -->\n  <!-- @me: y -->\n  zwei\n");
    expect(readComments(t).map((c) => c.target)).toEqual([
      { line: 1, type: "list_item_open" },
      { line: 1, type: "list_item_open" },
    ]);
    expect(deleteComment(t, 1)).toBe("- eins\n- <!-- @me: y -->\n  zwei\n");
  });

  it("puts a comment in a quote behind the quote marker", () => {
    const q = "> a\n>\n> b\n";
    expect(insertComment(q, { line: 2, type: "paragraph_open" }, "ai", "x")).toBe("> a\n>\n> <!-- @ai: x -->\n>\n> b\n");
    expect(insertComment(q, { line: 0, type: "blockquote_open" }, "ai", "x")).toBe("<!-- @ai: x -->\n\n> a\n>\n> b\n");
  });
});

describe("reading", () => {
  const src = read("existing.md");
  const all = readComments(src);

  it("finds the known comments and nothing else", () => {
    expect(all.map((c) => c.head)).toEqual(["@ai", "@me#erledigt", "@you", "@ai#foo", "@ai", "@ai", "@me"]);
    expect(readComments(read("foreign.md"))).toEqual([]);
    expect(readComments(read("blocks.md"))).toEqual([]);
  });

  it("is tolerant about the colon and unknown status words", () => {
    expect(all[2]).toMatchObject({ type: "you", status: null, text: "bitte gegenlesen" });
    expect(all[1]).toMatchObject({ type: "me", status: "erledigt", text: "Quelle prüfen" });
    expect(all[3]).toMatchObject({ type: "ai", status: null, text: "unbekannter Status" });
    expect(all[4].text).toBe("Mehrzeiliger\nKommentar");
  });

  it("gives every comment its block, or its container when nothing follows", () => {
    expect(all[1].target).toEqual(all[2].target);
    expect(all[5].target?.type).toBe("list_item_open");
    expect(all[6].target).toBeNull();
    expect(all[6].container?.type).toBe("blockquote_open");
  });

  it("leaves the head alone when reopening an unknown status", () => {
    expect(setDone(src, all[3].line, false)).toBe(src);
    expect(setDone(src, all[3].line, true)).toContain("<!-- @ai#erledigt: unbekannter Status -->");
  });
});

describe("table rows and columns", () => {
  const src = "| Obst | Preis |\n|---|---|\n| Apfel | 3 |\n| Birne | |\n";
  const row = { line: 2, type: "tr_open" };
  const column = { line: 0, type: "column", col: 1 };

  it("writes a row's comment into its first cell, a column's into its header cell", () => {
    const s = insertComment(insertComment(src, row, "ai", "prüfen"), column, "me", "runden");
    expect(s).toBe("| Obst | Preis<!-- @me[spalte]: runden --> |\n|---|---|\n| Apfel<!-- @ai[zeile]: prüfen --> | 3 |\n| Birne | |\n");
    expect(readComments(s).map((c) => [c.type, c.text, c.target])).toEqual([
      ["me", "runden", column],
      ["ai", "prüfen", row],
    ]);
  });

  it("keeps a pipe, makes one line of several, and takes everything back", () => {
    const s = insertComment(src, row, "ai", "a | b\nund `c`");
    expect(s).toContain("Apfel<!-- @ai[zeile]: a \\| b und `c` --> | 3 |");
    const [c] = readComments(s);
    expect(c.text).toBe("a | b und `c`");
    expect(deleteComment(s, atOf(c))).toBe(src);
    expect(editComment(s, atOf(c), "neu")).toContain("Apfel<!-- @ai[zeile]: neu --> | 3 |");
    expect(setDone(s, atOf(c), true)).toContain("<!-- @ai#erledigt[zeile]: a \\| b");
  });

  it("tells apart the comments of one line, also without outer pipes and in a quote", () => {
    for (const table of ["A | B\n--|--\n1 | 2\n", "> | A | B |\n> |---|---|\n> | 1 | 2 |\n"]) {
      const block = { line: 0, type: "column", col: 1 };
      const two = insertComment(insertComment(table, block, "ai", "eins"), { line: 0, type: "tr_open" }, "me", "zwei");
      expect(readComments(two).map((c) => [c.text, c.target?.type])).toEqual([
        ["zwei", "tr_open"],
        ["eins", "column"],
      ]);
      expect(deleteComment(deleteComment(two, { line: 0, nth: 1 }), { line: 0, nth: 0 })).toBe(table);
    }
  });

  it("takes a comment quoted as code for code", () => {
    expect(readComments("| `<!-- @ai[zeile]: x -->` |\n|---|\n")).toEqual([]);
  });

  it("finds a comment again after rows were added above", () => {
    const seen = insertComment(src, row, "ai", "x");
    const now = seen.replace("| Apfel", "| Kiwi | 1 |\n| Apfel");
    expect(relocateComment(seen, now, { line: 2, nth: 0 })).toEqual({ line: 3, nth: 0 });
    expect(relocateBlock(src, src.replace("| Apfel", "| Kiwi | 1 |\n| Apfel"), row)).toEqual({ line: 3, type: "tr_open" });
  });
});

describe("refusals", () => {
  it("does not comment inside the front matter", () => {
    const src = read("frontmatter.md");
    expect(annotatableBlocks(src).every((b) => b.line >= 4)).toBe(true);
    expect(() => insertComment(src, { line: 1, type: "paragraph_open" }, "ai", "x")).toThrow(AnnotateError);
  });

  it("does not comment a comment, or a line that starts no block", () => {
    const src = read("existing.md");
    expect(() => insertComment(src, { line: 2, type: "html_block" }, "ai", "x")).toThrow(AnnotateError);
    expect(() => insertComment("a\nb\n", { line: 1, type: "paragraph_open" }, "ai", "x")).toThrow(AnnotateError);
  });

  it("knows only its types", () => {
    expect(() => insertComment("a\n", { line: 0, type: "paragraph_open" }, "foo" as never, "x")).toThrow(AnnotateError);
  });
});

describe("finding again what was seen (Z6)", () => {
  const seen = "# T\n\nErster.\n\nZweiter.\n";
  const block = { line: 4, type: "paragraph_open" };

  it("keeps the place when nothing changed", () => {
    expect(relocateBlock(seen, seen, block)).toEqual(block);
  });

  it("follows a block that moved", () => {
    const now = "# T\n\nNeu davor.\n\nErster.\n\nZweiter.\n";
    expect(relocateBlock(seen, now, block)).toEqual({ line: 6, type: "paragraph_open" });
  });

  it("gives up when the block is gone or not the only one", () => {
    expect(relocateBlock(seen, "# T\n\nErster.\n\nZweiter, geändert.\n", block)).toBeNull();
    expect(relocateBlock(seen, "# T\n\nZweiter.\n\nErster.\n\nZweiter.\n", block)).toBeNull();
  });

  it("follows a comment by its head and text", () => {
    const withComment = insertComment(seen, block, "ai", "kürzen");
    const now = "Neu.\n\n" + withComment;
    expect(relocateComment(withComment, now, 4)).toBe(6);
    expect(relocateComment(withComment, now.replace("kürzen", "anders"), 4)).toBeNull();
    expect(relocateComment(withComment, withComment.replace("\n\nErster", "\n\n<!-- @ai: kürzen -->\n\nErster"), 4)).toBeNull();
  });
});
