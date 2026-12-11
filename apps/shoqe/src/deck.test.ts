import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createMarkdown } from "@qiew/frame/markdown";
import { annotatableBlocks, atOf, deleteComment, insertComment, readComments, setDone } from "@qiew/frame/md-annotate/annotate";
import { installNotes } from "@qiew/frame/md-annotate/notes";
import { isDark, luminance } from "./color";
import { buildDeck, readImageAlt, slideAt } from "./deck";

const md = createMarkdown();
const deck = (text: string) => buildDeck(md, text, "datei");
/** What a slide shows, per column, as HTML. */
const html = (text: string, i = 0) => deck(text).slides[i].columns.map((c) => md.renderer.render(c, md.options, {}));

describe("splitting into slides", () => {
  it("splits at `---` lines and keeps the lines of the file", () => {
    const d = deck("# A\n\n---\n\n## B\n\nText\n\n---\n\nC\n");
    expect(d.slides.map((s) => [s.start, s.end, s.title])).toEqual([
      [0, 1, "A"],
      [3, 7, "B"],
      [9, 11, ""],
    ]);
    expect(html("# A\n\n---\n\n## B\n\nText\n", 1)).toEqual(['<h2 id="b" data-line="5">B</h2>\n<p data-line="7">Text</p>\n']);
  });

  it("splits at every rule, like Marp: `***`, `___` and `- - -` too", () => {
    expect(deck("A\n\n***\n\nB\n\n___\n\nC\n\n- - -\n\nD\n").slides).toHaveLength(4);
  });

  it("leaves the front matter out", () => {
    const d = deck("---\ntitle: Vortrag\n---\n\n# A\n\n---\n\nB\n");
    expect(d.meta.title).toBe("Vortrag");
    expect(d.slides).toHaveLength(2);
    expect(d.slides[0].title).toBe("A");
  });

  it("does not split at a rule in code, under a heading text, in a list or a quote", () => {
    const d = deck("```\n---\n```\n\nSetext\n---\n\n- a\n\n  ---\n\n> ***\n");
    expect(d.slides).toHaveLength(1);
    expect(d.slides[0].title).toBe("Setext");
  });

  it("has no empty slides at the ends", () => {
    expect(deck("\n---\n\n# A\n\n---\n").slides).toHaveLength(1);
    expect(deck("").slides).toHaveLength(1);
  });

  it("finds the slide of a line", () => {
    const d = deck("# A\n\n---\n\n## B\n\n---\n\nC\n");
    expect([0, 1, 2, 3, 4, 6, 8].map((l) => slideAt(d, l))).toEqual([0, 0, 0, 1, 1, 1, 2]);
  });
});

describe("directives, as in Marp", () => {
  it("carries a directive on to the following slides", () => {
    const d = deck("A\n\n---\n\n<!-- footer: Fuß -->\n\nB\n\n---\n\nC\n");
    expect(d.slides.map((s) => s.look.footer)).toEqual(["", "Fuß", "Fuß"]);
  });

  it("keeps a directive with `_` to its own slide", () => {
    const d = deck("<!-- class: invert -->\n\nA\n\n---\n\n<!-- _class: lead -->\n\nB\n\n---\n\nC\n");
    expect(d.slides.map((s) => s.look.class)).toEqual(["invert", "lead", "invert"]);
    expect(d.slides.map((s) => s.invert)).toEqual([true, false, true]);
  });

  it("takes slide directives from the front matter as defaults", () => {
    const d = deck("---\nheader: Kopf\n_footer: nur eins\npaginate: true\n---\n\nA\n\n---\n\nB\n");
    expect(d.slides.map((s) => [s.look.header, s.look.footer, s.page])).toEqual([
      ["Kopf", "nur eins", 1],
      ["Kopf", "", 2],
    ]);
  });

  it("reads several directives in one comment, anywhere in the slide, and does not show them", () => {
    const d = deck("Text\n\n<!--\n_header: Kopf\nbackgroundColor: \"#123\"\n-->\n");
    expect(d.slides[0].look.header).toBe("Kopf");
    expect(d.slides[0].look.backgroundcolor).toBe("#123");
    expect(html("Text\n\n<!-- _class: lead -->\n")[0]).toBe('<p data-line="1">Text</p>\n');
  });

  it("counts pages with paginate true, false, hold and skip", () => {
    const d = deck(
      "<!-- paginate: true -->\n\nA\n\n---\n\n<!-- _paginate: skip -->\n\nB\n\n---\n\nC\n\n---\n\n<!-- _paginate: hold -->\n\nD\n\n---\n\n<!-- _paginate: false -->\n\nE\n\n---\n\nF\n",
    );
    expect(d.slides.map((s) => s.page)).toEqual([1, null, 2, 2, null, 4]);
  });

  it("notes values it cannot use and passes over unknown keys", () => {
    const s = deck("<!-- _paginate: maybe -->\n<!-- _color: red; x: y -->\n\nText\n").slides[0];
    expect(s.invalid).toEqual(["_paginate: maybe", "_color: red; x: y"]);
    expect(s.look.paginate).toBe("false");
  });

  it("sets global directives from a comment too", () => {
    expect(deck("<!-- size: 4:3 -->\n\nA\n").meta.size).toBe("4:3");
    expect(deck("<!-- theme: gaia -->\n\nA\n").meta.theme).toBe("shoqe");
  });
});

describe("notes", () => {
  it("takes every other comment as a speaker note, but not comments for the reader", () => {
    const s = deck("## A\n\n<!-- Hier: kurz die Geschichte -->\n\n<!-- @ai: kürzer -->\n\nText\n").slides[0];
    expect(s.notes).toEqual(["Hier: kurz die Geschichte"]);
    expect(md.renderer.render(s.columns[0], md.options, {})).toContain("@ai: kürzer");
    expect(md.renderer.render(s.columns[0], md.options, {})).not.toContain("Geschichte");
  });
});

describe("kinds and columns", () => {
  it("shows a slide of headings alone as a title slide", () => {
    expect(deck("# A\n## B\n").slides[0].kind).toBe("title");
    expect(deck("# A\n\nText\n").slides[0].kind).toBe("default");
    expect(deck("<!-- _class: section -->\n\n# A\n").slides[0].kind).toBe("section");
    expect(deck("<!-- _class: lead -->\n\n# A\n").slides[0].kind).toBe("lead");
  });

  it("splits the class `columns` at `<!-- column -->`", () => {
    const cols = html("<!-- _class: columns -->\n\n## A\n\nlinks\n\n<!-- column -->\n\nrechts\n");
    expect(cols).toHaveLength(2);
    expect(cols[0]).toContain("links");
    expect(cols[1]).toBe('<p data-line="9">rechts</p>\n');
    expect(deck("<!-- _class: columns 40/60 -->\n\nA\n\n<!-- column -->\n\nB\n").slides[0].split).toEqual([40, 60]);
    expect(deck("<!-- _class: columns 40/60 -->\n\nA\n").slides[0].split).toEqual([1]);
  });

  it("drops the marker outside `columns`", () => {
    expect(html("A\n\n<!-- column -->\n\nB\n")).toHaveLength(1);
  });
});

describe("pictures, as in Marp", () => {
  it("reads the keywords in the alt text", () => {
    expect(readImageAlt("bg")).toMatchObject({ bg: true, side: null, size: "cover", alt: "" });
    expect(readImageAlt("bg left:40% contain Plan")).toMatchObject({ bg: true, side: "left", width: 40, size: "contain", alt: "Plan" });
    expect(readImageAlt("bg right fit")).toMatchObject({ side: "right", width: 50, size: "contain" });
    expect(readImageAlt("w:300px h:200 sepia Logo")).toMatchObject({ bg: false, style: "width: 300px; height: 200px", alt: "Logo" });
    expect(readImageAlt("Blick nach left")).toMatchObject({ bg: false, side: null, alt: "Blick nach left" });
  });

  it("takes backgrounds out of the text", () => {
    const s = deck("![bg](bild.jpg)\n![bg left:30%](seite.png)\n\n## A\n").slides[0];
    expect(s.background).toEqual({ src: "bild.jpg", alt: "", size: "cover" });
    expect(s.side).toEqual({ src: "seite.png", alt: "", size: "cover", side: "left", width: 30 });
    expect(md.renderer.render(s.columns[0], md.options, {})).not.toContain("img");
    expect(s.kind).toBe("title");
  });

  it("sizes an image in the text and cleans its alt text", () => {
    expect(html("![w:200px Logo](logo.svg)\n")[0]).toContain('<img src="logo.svg" alt="Logo" style="width: 200px">');
    expect(html("- Text ![h:40](logo.svg)\n")[0]).toContain('style="height: 40px"');
  });

  it("takes `backgroundImage: url(…)` as a background picture and keeps gradients as CSS", () => {
    expect(deck("<!-- _backgroundImage: url('a.png') -->\n\nA\n").slides[0].background?.src).toBe("a.png");
    const g = deck("<!-- _backgroundImage: linear-gradient(#fff, #eee) -->\n\nA\n").slides[0];
    expect(g.background).toBeNull();
    expect(g.look.backgroundimage).toBe("linear-gradient(#fff, #eee)");
  });
});

describe("colours", () => {
  it("tells dark from light", () => {
    expect(luminance("rgb(255, 255, 255)")).toBeCloseTo(1);
    expect(isDark("rgb(30, 30, 30)")).toBe(true);
    expect(isDark("rgb(248, 249, 250)")).toBe(false);
    expect(isDark("color(srgb 0.18 0.2 0.25)")).toBe(true);
    expect(isDark("oklch(0.5 0.1 200)")).toBe(false);
  });
});

describe("the example", () => {
  it("has six slides with the expected kinds", () => {
    const text = readFileSync(new URL("../example.shoqe.md", import.meta.url), "utf8");
    const d = buildDeck(md, text);
    expect(d.meta.title).toBe("Shoqe");
    expect(d.slides.map((s) => s.kind)).toEqual(["title", "default", "section", "default", "lead", "default"]);
    expect(d.slides[3].columns).toHaveLength(2);
    expect(d.slides.map((s) => s.page)).toEqual([null, 1, 2, 3, 4, 5]);
    expect(d.slides[0].look.header).toBe("");
    expect(d.slides[1].look.header).toBe("Qiew Suite");
    expect(d.slides[1].notes).toHaveLength(1);
  });
});

describe("the format description (shoqe --format)", () => {
  it("plays its example as it says", () => {
    const text = readFileSync(new URL("../FORMAT.md", import.meta.url), "utf8");
    const example = /````markdown\n([\s\S]*?)\n````/.exec(text)![1];
    const d = buildDeck(md, example);
    expect(d.meta.title).toBe("Release 2.0");
    expect(d.slides.map((s) => s.kind)).toEqual(["title", "default", "section", "default", "default", "lead"]);
    expect(d.slides.map((s) => s.page)).toEqual([null, 1, 2, 3, 4, 5]);
    expect(d.slides[1].notes).toEqual(["Speaker note: mention the beta testers."]);
    expect(d.slides[3].side).toMatchObject({ side: "left", width: 40 });
    expect(d.slides[4].split).toEqual([40, 60]);
  });
});

/**
 * Z9: a comment changes nothing about the slides – not their number, kinds, directives, columns,
 * notes or pictures, and no block but the marks. Also with the comment core's grouping installed
 * (main.ts), and for every block of the examples.
 */
describe("comments leave the slides alone (Z9)", () => {
  const mdNotes = createMarkdown();
  installNotes(mdNotes);
  /** What a deck is, without its lines (a comment moves them) and its marks. */
  const shape = (text: string) =>
    buildDeck(mdNotes, text, "datei").slides.map((s) => ({
      look: s.look,
      kind: s.kind,
      invert: s.invert,
      split: s.split,
      page: s.page,
      background: s.background,
      side: s.side,
      notes: s.notes,
      invalid: s.invalid,
      title: s.title,
      columns: s.columns.map((c) =>
        mdNotes.renderer
          .render(c, mdNotes.options, {})
          .replace(/<button type="button" class="notes[^]*?<\/button>\n/g, "")
          .replace(/ data-line="\d+"/g, "")
          .replace(/ data-target="[^"]*"/g, "")
          // a mark in a list item is a block: markdown-it breaks the line after <li>, which shows nothing
          .replace(/<li>\n/g, "<li>"),
      ),
    }));
  const files = {
    example: readFileSync(new URL("../example.shoqe.md", import.meta.url), "utf8"),
    format: /````markdown\n([\s\S]*?)\n````/.exec(readFileSync(new URL("../FORMAT.md", import.meta.url), "utf8"))![1],
  };

  for (const [name, text] of Object.entries(files)) {
    it(`on every block of the ${name}, added, ticked and removed`, () => {
      const before = shape(text);
      const blocks = annotatableBlocks(text);
      expect(blocks.length).toBeGreaterThan(5);
      for (const b of blocks) {
        const added = insertComment(text, b, "ai", "Kürzer, bitte: --> kein Ende");
        expect(shape(added), `${b.type} in line ${b.line + 1}`).toEqual(before);
        const c = readComments(added).find((x) => x.text.startsWith("Kürzer"))!;
        const ticked = setDone(added, atOf(c), true);
        expect(shape(ticked)).toEqual(before);
        expect(deleteComment(ticked, atOf(c))).toBe(text);
      }
    });
  }

  it("shows the marks on the slide of their block", () => {
    const text = "# A\n\n---\n\n## B\n\n- eins\n- zwei\n";
    const b = annotatableBlocks(text).find((x) => x.type === "list_item_open" && x.line === 7)!;
    const d = buildDeck(mdNotes, insertComment(text, b, "ai", "Mehr"), "datei");
    const html = mdNotes.renderer.render(d.slides[1].columns.flat(), mdNotes.options, {});
    expect(html).toContain('class="notes"');
    expect(d.slides[1].notes).toEqual([]);
  });
});
