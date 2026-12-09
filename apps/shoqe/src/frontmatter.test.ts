import { describe, expect, it } from "vitest";
import { isDirective, parsePairs, parseTheme, readFrontMatter, themeValue } from "./frontmatter";

describe("front matter", () => {
  it("reads the global values and blanks its lines", () => {
    const { meta, body } = readFrontMatter("---\nmarp: true\ntitle: \"Vortrag: Teil 1\"\nsize: 4:3\nlang: de\ntheme: shoqe-line\n---\n# A\n", "datei");
    expect(meta).toMatchObject({ title: "Vortrag: Teil 1", size: "4:3", lang: "de", theme: "shoqe-line", invalid: [] });
    expect(body).toBe("\n\n\n\n\n\n\n# A\n");
  });

  it("has Marp's defaults and the file's name for a missing title", () => {
    const { meta, directives } = readFrontMatter("# A\n", "datei");
    expect(meta).toMatchObject({ title: "datei", size: "16:9", theme: "shoqe" });
    expect(directives).toEqual([]);
  });

  it("hands slide directives on and passes over unknown keys and nesting", () => {
    const { meta, directives } = readFrontMatter("---\nheader: Kopf\n_class: lead\nfoo: bar\nstyle: |\n  section { color: red }\n---\n");
    expect(directives).toEqual([
      ["header", "Kopf"],
      ["_class", "lead"],
    ]);
    expect(meta.invalid).toEqual([]);
  });

  it("notes a size it does not know, and takes other themes as its own", () => {
    expect(readFrontMatter("---\nsize: 21:9\n---\n").meta.invalid).toEqual(["size: 21:9"]);
    expect(readFrontMatter("---\ntheme: gaia\n---\n").meta.theme).toBe("shoqe");
    expect(readFrontMatter("---\ntheme: plain\n---\n").meta.theme).toBe("plain");
  });

  it("takes a kit theme and a form from one line of theme", () => {
    expect(readFrontMatter("---\ntheme: fjord\n---\n").meta).toMatchObject({ theme: "shoqe", colors: "fjord" });
    expect(parseTheme("fjord line")).toEqual({ form: "shoqe-line", colors: "fjord" });
    expect(parseTheme("plain Colorful")).toEqual({ form: "plain", colors: "colorful" });
    expect(parseTheme("shoqe-line")).toEqual({ form: "shoqe-line", colors: null });
    // By the name the menu shows, English or German, as well as by the id
    expect(parseTheme("amber line")).toEqual({ form: "shoqe-line", colors: "elegance" });
    expect(parseTheme("Bernstein")).toEqual({ form: "shoqe", colors: "elegance" });
    expect(parseTheme("kirschblüte plain")).toEqual({ form: "plain", colors: "colorful" });
    expect(parseTheme("Volcano")).toEqual({ form: "shoqe", colors: "graphite" });
    // Marp's own themes and "auto" are no kit theme for slides: the viewer's theme stays
    expect(parseTheme("gaia")).toEqual({ form: "shoqe", colors: null });
    expect(parseTheme("auto")).toEqual({ form: "shoqe", colors: null });
  });

  it("writes theme the way it reads it", () => {
    expect(themeValue("shoqe", "fjord")).toBe("fjord");
    expect(themeValue("shoqe-line", "fjord")).toBe("fjord line");
    expect(themeValue("plain", "moon")).toBe("moon plain");
    // By the name the menu shows, not the id
    expect(themeValue("shoqe", "elegance")).toBe("amber");
    expect(themeValue("shoqe-line", "paper")).toBe("dune line");
    expect(themeValue("shoqe-line", null)).toBe("shoqe-line");
    expect(themeValue("plain", null)).toBe("plain");
    expect(themeValue("shoqe", null)).toBeNull();
    for (const v of ["fjord", "fjord line", "moon plain", "amber line", "dune", "shoqe-line", "plain"]) {
      const { form, colors } = parseTheme(v);
      expect(themeValue(form, colors)).toBe(v);
    }
  });

  it("needs a closing line", () => {
    const text = "---\ntitle: X\n\n# A\n";
    expect(readFrontMatter(text).body).toBe(text);
  });
});

describe("directive comments", () => {
  it("reads `key: value` lines, and nothing else", () => {
    expect(parsePairs(" _footer: \"\" ")).toEqual([["_footer", ""]]);
    expect(parsePairs("\nheader: A\npaginate: true\n")).toEqual([
      ["header", "A"],
      ["paginate", "true"],
    ]);
    expect(parsePairs("Hier kurz erzählen.")).toBeNull();
    expect(parsePairs("http://x")).toBeNull();
  });

  it("knows Marp's directives", () => {
    expect(["paginate", "_class", "backgroundColor", "theme", "headingDivider"].every(isDirective)).toBe(true);
    expect(isDirective("layout")).toBe(false);
  });
});
