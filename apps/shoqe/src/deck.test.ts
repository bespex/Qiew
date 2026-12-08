import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createMarkdown } from "@qiew/frame/markdown";
import { buildDeck, slideAt } from "./deck";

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

  it("leaves the front matter out", () => {
    const d = deck("---\ntitle: Vortrag\n---\n\n# A\n\n---\n\nB\n");
    expect(d.meta.title).toBe("Vortrag");
    expect(d.slides).toHaveLength(2);
    expect(d.slides[0].title).toBe("A");
  });

  it("does not split at `---` in code, under a heading text, in a list or at `***`", () => {
    const d = deck("```\n---\n```\n\nSetext\n---\n\n- a\n\n  ---\n\n***\n\nEnde\n");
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

describe("directives", () => {
  it("reads layout, header and footer at the start and does not show them", () => {
    const d = deck("<!-- layout: columns 40/60 -->\n<!-- header: Kapitel 2 -->\n<!-- footer: none -->\n\n## A\n");
    const s = d.slides[0];
    expect(s.layout).toEqual({ name: "columns", split: [40, 60] });
    expect(s.header).toEqual(["Kapitel 2", "", ""]);
    expect(s.footer).toBeNull();
    expect(html("<!-- layout: center -->\n\n> Zitat\n")[0]).not.toContain("layout");
  });

  it("takes notes among the directives and keeps them", () => {
    const s = deck("<!-- layout: center -->\n<!-- @ai: kürzer -->\n<!-- footer: none -->\n\nText\n").slides[0];
    expect(s.layout.name).toBe("center");
    expect(s.footer).toBeNull();
    expect(md.renderer.render(s.columns[0], md.options, {})).toContain("@ai: kürzer");
  });

  it("notes what it does not understand and shows the slide normally", () => {
    const s = deck("<!-- layout: spiral -->\n<!-- reveal: list -->\n\nText\n").slides[0];
    expect(s.layout.name).toBe("default");
    expect(s.unknown).toEqual(["layout: spiral", "reveal: list"]);
  });

  it("reads comments later in the slide as ordinary HTML comments", () => {
    const s = deck("Text\n\n<!-- layout: center -->\n").slides[0];
    expect(s.layout.name).toBe("default");
  });

  it("shows a slide of headings alone as a title slide", () => {
    expect(deck("# A\n## B\n").slides[0].layout.name).toBe("title");
    expect(deck("# A\n\nText\n").slides[0].layout.name).toBe("default");
    expect(deck("<!-- layout: section -->\n\n# A\n").slides[0].layout.name).toBe("section");
  });
});

describe("columns and pictures", () => {
  it("splits the layout `columns` at `<!-- column -->`", () => {
    const cols = html("<!-- layout: columns -->\n\n## A\n\nlinks\n\n<!-- column -->\n\nrechts\n");
    expect(cols).toHaveLength(2);
    expect(cols[0]).toContain("links");
    expect(cols[1]).toBe('<p data-line="9">rechts</p>\n');
    expect(deck("<!-- layout: columns -->\n\nA\n").slides[0].layout.split).toEqual([50, 50]);
  });

  it("drops the marker outside `columns`", () => {
    expect(html("A\n\n<!-- column -->\n\nB\n")).toHaveLength(1);
  });

  it("takes the first picture into the image column", () => {
    const s = deck("<!-- layout: image-right 40 -->\n\n## A\n\n![Plan](plan.svg)\n\n- Punkt\n").slides[0];
    expect(s.layout).toEqual({ name: "image-right", split: [40] });
    expect(md.renderer.render(s.image!, md.options, {})).toContain('src="plan.svg"');
    expect(md.renderer.render(s.columns[0], md.options, {})).not.toContain("plan.svg");
  });

  it("takes a diagram as a picture, not an image inside text", () => {
    const s = deck("<!-- layout: image-left -->\n\nSiehe ![x](x.png) hier\n\n```mermaid\nA-->B\n```\n").slides[0];
    expect(s.image?.[0].type).toBe("fence");
  });
});

describe("the example", () => {
  it("has six slides with the expected layouts", () => {
    const text = readFileSync(new URL("../example.shoqe.md", import.meta.url), "utf8");
    const d = buildDeck(md, text);
    expect(d.meta.title).toBe("Shoqe");
    expect(d.slides.map((s) => s.layout.name)).toEqual(["title", "default", "title", "columns", "center", "default"]);
    expect(d.slides[3].columns).toHaveLength(2);
  });
});
