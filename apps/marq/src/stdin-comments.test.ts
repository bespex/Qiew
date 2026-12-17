import { describe, expect, it } from "vitest";
import { blockSource } from "@qiew/frame/md-annotate/annotate";
import { type SentComment, addMessage, commentableBlocks, containment, findBlock, likeness, markdownList, newId, removeMessage } from "./stdin-comments";

const DOC = "# Titel\n\nAbsatz eins.\n\nAbsatz zwei.\n";

describe("the source of a block", () => {
  it("is the block as written, its line counted from 0", () => {
    const blocks = commentableBlocks(DOC);
    const second = blocks.filter((b) => b.type === "paragraph_open")[1];
    expect(second.line + 1).toBe(5);
    expect(blockSource(DOC, second)).toBe("Absatz zwei.");
  });

  it("takes a code block and a list item whole, without the blank line after it", () => {
    const src = "```js\nlet a;\n```\n\n- eins\n  weiter\n\n- zwei\n";
    const blocks = commentableBlocks(src);
    expect(blockSource(src, blocks.find((b) => b.type === "fence")!)).toBe("```js\nlet a;\n```");
    expect(blockSource(src, blocks.find((b) => b.type === "list_item_open")!)).toBe("- eins\n  weiter");
    expect(blocks.some((b) => b.type === "tr_open" || b.type === "column")).toBe(false);
  });
});

describe("the messages", () => {
  const c: SentComment = { id: "k3f9a2c1xyz0", block: { line: 4, type: "paragraph_open" }, quote: "Absatz zwei.", text: "Warum?", state: "unsent" };

  it("name the first line from 1 and the document", () => {
    expect(addMessage(c, "s:3")).toEqual({ action: "block_comment", id: c.id, doc: "s:3", line: 5, quote: "Absatz zwei.", text: "Warum?" });
    expect(removeMessage(c, null)).toEqual({ action: "block_comment_remove", id: c.id, doc: undefined });
  });

  it("have ids the receiver takes", () => {
    expect(newId()).toMatch(/^[a-z0-9]{12}$/);
  });
});

describe("finding the block again in a new version", () => {
  const para = (line: number) => ({ line, type: "paragraph_open" });

  it("finds the same text where it moved", () => {
    const now = "# Titel\n\nNeu davor.\n\nAbsatz eins.\n\nAbsatz zwei.\n";
    expect(findBlock(now, para(4), "Absatz zwei.")).toEqual(para(6));
  });

  it("follows a block that is still being written", () => {
    const now = "# Titel\n\nAbsatz eins.\n\nAbsatz zwei, und noch viel mehr Text dazu.\n";
    expect(findBlock(now, para(4), "Absatz zwei,")).toEqual(para(4));
  });

  it("finds a block that grew around what was quoted, but not by a short quote", () => {
    expect(findBlock("Absatz zwei, etwas umformuliert.\n", para(0), "Absatz zwei.")).toEqual(para(0));
    expect(findBlock("Ja, das geht so nicht weiter.\n", para(0), "Ja.")).toBeNull();
  });

  it("finds a block changed a little, and not one that is gone", () => {
    expect(findBlock("Der schnelle braune Fuchs springt.\n", para(0), "Der schnelle braune Fuchs sprang.")).toEqual(para(0));
    expect(findBlock("Ganz etwas anderes steht hier.\n", para(0), "Der schnelle braune Fuchs sprang.")).toBeNull();
    expect(findBlock("# Absatz zwei.\n", para(0), "Absatz zwei.")).toBeNull();
  });

  it("takes the nearest of equal blocks", () => {
    const now = "Gleich.\n\nAnders.\n\nGleich.\n";
    expect(findBlock(now, para(3), "Gleich.")).toEqual(para(4));
  });

  it("measures likeness from 0 to 1", () => {
    expect(likeness("abc", "abc")).toBe(1);
    expect(likeness("abcd", "wxyz")).toBe(0);
    expect(containment("xx abcd yy", "abcd")).toBe(1);
  });
});

it("lists the comments as Markdown, each under its block quoted", () => {
  const list = markdownList([
    { id: "a", block: { line: 0, type: "paragraph_open" }, quote: "Zeile 1\n\nZeile 2", text: "Kürzer, bitte.", state: "unsent" },
    { id: "b", block: { line: 4, type: "heading_open" }, quote: "# Titel", text: "Besser?", state: "sent" },
  ]);
  expect(list).toBe("> Zeile 1\n>\n> Zeile 2\n\nKürzer, bitte.\n\n---\n\n> # Titel\n\nBesser?\n");
});
