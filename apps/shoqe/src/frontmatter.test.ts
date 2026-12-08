import { describe, expect, it } from "vitest";
import { DEFAULT_FOOTER, fill, parseBar, readFrontMatter } from "./frontmatter";

describe("front matter", () => {
  it("reads the flat list and leaves its lines empty", () => {
    const text = '---\nshoqe: 1\ntitle: "Qiew – ein Viewer"\nauthor: be spex\naspect: 4:3\nlang: de\n---\n\n# A\n';
    const { meta, body } = readFrontMatter(text, "datei");
    expect(meta).toMatchObject({ title: "Qiew – ein Viewer", author: "be spex", aspect: "4:3", lang: "de", unknown: [] });
    expect(body.split("\n")).toHaveLength(text.split("\n").length);
    expect(body).toBe("\n\n\n\n\n\n\n\n# A\n");
  });

  it("uses the file name and the defaults without front matter", () => {
    const { meta, body } = readFrontMatter("# A\n\n---\n\nB\n", "vortrag");
    expect(meta).toMatchObject({ title: "vortrag", aspect: "16:9", header: null, footer: DEFAULT_FOOTER });
    expect(body).toBe("# A\n\n---\n\nB\n");
  });

  it("is no front matter when it is not closed", () => {
    expect(readFrontMatter("---\ntitle: x\n\n# A").body).toBe("---\ntitle: x\n\n# A");
  });

  it("notes keys and values it does not know", () => {
    const { meta } = readFrontMatter("---\ntheme: dark\naspect: 21:9\nfoo\n---\n");
    expect(meta.unknown).toEqual(["theme", "aspect: 21:9", "foo"]);
    expect(meta.aspect).toBe("16:9");
  });

  it("reads header and footer, `none` switches them off", () => {
    const { meta } = readFrontMatter('---\nheader: Qiew Suite\nfooter: none\n---\n');
    expect(meta.header).toEqual(["Qiew Suite", "", ""]);
    expect(meta.footer).toBeNull();
  });
});

describe("header and footer", () => {
  it("has three fields at ` | `, a value without one stands left", () => {
    expect(parseBar("{author} | {title} | {n} / {total}")).toEqual(["{author}", "{title}", "{n} / {total}"]);
    expect(parseBar("links")).toEqual(["links", "", ""]);
    expect(parseBar(" | Mitte")).toEqual(["", "Mitte", ""]);
    expect(parseBar("| | rechts")).toEqual(["", "", "rechts"]);
    expect(parseBar("a \\| b | c")).toEqual(["a | b", "c", ""]);
    expect(parseBar("none")).toBeNull();
    expect(parseBar("")).toBeNull();
  });

  it("fills the placeholders", () => {
    const values = { title: "T", author: "A", date: "D", n: 3, total: 12 };
    expect(fill("{author} – {title}, {date}: {n} / {total} {other}", values)).toBe("A – T, D: 3 / 12 {other}");
  });
});
