import { describe, expect, it } from "vitest";
import { createMarkdown, joinPath } from "./markdown";

const md = createMarkdown();

describe("Markdown pipeline", () => {
  it("gives headings GitHub-style ids, numbered when repeated", () => {
    expect(md.render("# Über uns\n\n## Setup!\n\n## Setup")).toBe(
      '<h1 id="über-uns" data-line="1">Über uns</h1>\n' +
        '<h2 id="setup" data-line="3">Setup!</h2>\n' +
        '<h2 id="setup-1" data-line="5">Setup</h2>\n',
    );
  });

  it("marks every block with the line it starts on", () => {
    expect(md.render("Text\n\n- a\n- b")).toBe(
      '<p data-line="1">Text</p>\n<ul data-line="3">\n<li data-line="3">a</li>\n<li data-line="4">b</li>\n</ul>\n',
    );
  });

  it("leaves a placeholder with the source for a mermaid block", () => {
    expect(md.render("```mermaid\nA --> B\n```")).toBe(
      '<div class="mermaid-block" data-line="1"><pre class="mermaid-source"><code>A --&gt; B\n</code></pre></div>\n',
    );
  });

  it("renders other fences as code and formulas as placeholders", () => {
    expect(md.render("```js\nx\n```")).toBe('<pre><code data-line="1" class="language-js">x\n</code></pre>\n');
    expect(md.render("$x$")).toBe('<p data-line="1"><span class="math-inline">x</span></p>\n');
  });
});

describe("joinPath", () => {
  it("resolves relative paths, also upwards and URL-encoded", () => {
    expect(joinPath("/home/a/docs", "bilder/x.png")).toBe("/home/a/docs/bilder/x.png");
    expect(joinPath("/home/a/docs", "./../bilder/x.png")).toBe("/home/a/bilder/x.png");
    expect(joinPath("/home/a/docs", "mein%20bild.png")).toBe("/home/a/docs/mein bild.png");
    expect(joinPath("C:\\Users\\a", "b\\c.png")).toBe("C:\\Users\\a\\b\\c.png");
  });
});
