import { describe, expect, it } from "vitest";
import { filterLibrary, type LibraryItem } from "./resources";

const item = (over: Partial<LibraryItem>): LibraryItem => ({
  key: over.title ?? "x",
  title: "Untitled",
  description: null,
  type: "deck",
  moduleSlug: null,
  moduleTitle: null,
  href: "#",
  external: false,
  staffOnly: false,
  ...over,
});

const items = [
  item({ title: "Accounting deck", moduleSlug: "accounting", moduleTitle: "Accounting" }),
  item({ title: "Three statements cheatsheet", type: "cheatsheet", moduleSlug: "accounting", moduleTitle: "Accounting" }),
  item({ title: "DCF deck", moduleSlug: "dcf", moduleTitle: "DCF", description: "WACC and terminal value" }),
  item({ title: "MA2 homework: answer key", type: "answer_key", moduleSlug: "ma", moduleTitle: "M&A" }),
];

describe("filterLibrary", () => {
  it("returns everything with no filters", () => {
    expect(filterLibrary(items, {})).toHaveLength(4);
  });

  it("searches title, description and module, all words required", () => {
    expect(filterLibrary(items, { q: "deck" }).map((i) => i.title)).toEqual(["Accounting deck", "DCF deck"]);
    expect(filterLibrary(items, { q: "wacc" }).map((i) => i.title)).toEqual(["DCF deck"]);
    expect(filterLibrary(items, { q: "accounting cheatsheet" }).map((i) => i.title)).toEqual([
      "Three statements cheatsheet",
    ]);
  });

  it("filters by module and type", () => {
    expect(filterLibrary(items, { module: "accounting" })).toHaveLength(2);
    expect(filterLibrary(items, { type: "answer_key" }).map((i) => i.title)).toEqual(["MA2 homework: answer key"]);
    expect(filterLibrary(items, { module: "accounting", type: "deck" })).toHaveLength(1);
  });
});
