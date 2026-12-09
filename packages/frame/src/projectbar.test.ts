import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: async () => null }));
vi.mock("@tauri-apps/plugin-clipboard-manager", () => ({ writeText: async () => {} }));

const { withComments } = await import("./projectbar");

describe("withComments", () => {
  it("is the plain reference without open comments", () => {
    expect(withComments("docs/a.md", [], true)).toBe("docs/a.md");
  });

  it("asks to work through comments written in the document, by line", () => {
    const text = withComments("docs/a.md", [{ open: true, ai: true, text: "Why 200 ms?\nName a source.", line: 12 }], true);
    expect(text.split("\n")[0]).toMatch(/^docs\/a\.md: work through the open @ai comment in it\. .*delete the comment/);
    expect(text.split("\n")[1]).toBe("- line 12: Why 200 ms? Name a source.");
  });

  it("counts several and names at most thirty", () => {
    const open = Array.from({ length: 32 }, (_, i) => ({ open: true, ai: true, text: `c${i}`, line: i + 1 }));
    const lines = withComments("a.md", open, true).split("\n");
    expect(lines[0]).toContain("the 32 open @ai comments");
    expect(lines).toHaveLength(1 + 30 + 1);
    expect(lines.at(-1)).toBe("- and 2 more");
  });

  it("lists comments sent elsewhere (Dirq) by file and line, without asking to delete them", () => {
    const text = withComments("src/a.rs\nsrc/b.rs", [{ open: true, ai: true, text: "What if 0?", line: 42, file: "src/a.rs" }], false);
    expect(text).toBe("The changes in these files:\n- src/a.rs\n- src/b.rs\nDo what the comment on its line asks:\n- src/a.rs:42: What if 0?");
    expect(text).not.toContain("delete");
  });
});
