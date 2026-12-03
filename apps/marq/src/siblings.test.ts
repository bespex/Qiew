import { describe, expect, it } from "vitest";
import { sortSiblings } from "./siblings";

describe("sortSiblings", () => {
  it("sorts by name, ignoring case, numbers by value", () => {
    expect(sortSiblings(["/d/b10.md", "/d/B2.md", "/d/a.md"], "/d/a.md")).toEqual(["/d/a.md", "/d/B2.md", "/d/b10.md"]);
  });
  it("keeps the file shown even if the directory does not list it", () => {
    expect(sortSiblings(["/d/b.md"], "/d/.a.md")).toEqual(["/d/.a.md", "/d/b.md"]);
  });
});
