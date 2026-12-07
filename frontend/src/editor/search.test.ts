// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { documentState } from "./document";
import { visualFormatting } from "./visual";
import { findMatches, findVisibleMatches, firstMatchAtOrAfter } from "./search";

describe("literal Markdown source search", () => {
  it("keeps UTF-16 offsets for Unicode and case-insensitive matches", () => {
    const source = "🦊 Café café Идея идея";
    expect(findMatches(source, "CAFÉ")).toEqual([{ from: 3, to: 7 }, { from: 8, to: 12 }]);
    expect(findMatches(source, "идея")).toEqual([{ from: 13, to: 17 }, { from: 18, to: 22 }]);
    expect(findMatches(source, "CAFÉ", true)).toEqual([]);
  });

  it("treats regex punctuation literally and wraps navigation", () => {
    const matches = findMatches("a **bold** and **bold**", "**");
    expect(matches).toEqual([{ from: 2, to: 4 }, { from: 8, to: 10 }, { from: 15, to: 17 }, { from: 21, to: 23 }]);
    expect(firstMatchAtOrAfter(matches, 16)).toBe(3);
    expect(firstMatchAtOrAfter(matches, 30)).toBe(0);
    expect(firstMatchAtOrAfter([], 0)).toBe(-1);
    expect(findMatches("text", "")).toEqual([]);
  });
});

describe("Visual search", () => {
  it("excludes hidden link destinations and Markdown delimiters", () => {
    const source = "# [site](https://example.com) example\n\n**bold** and bold";
    const state = documentState(source, visualFormatting);
    expect(findVisibleMatches(state, "example")).toEqual([{ from: source.indexOf(" example") + 1, to: source.indexOf(" example") + 8 }]);
    expect(findVisibleMatches(state, "**")).toEqual([]);
    expect(findVisibleMatches(state, "bold")).toHaveLength(2);
    expect(findMatches(source, "example")).toHaveLength(2);
    const revealed = state.update({ selection: { anchor: source.indexOf("example") } }).state;
    expect(findVisibleMatches(revealed, "example")).toHaveLength(1);
  });

  it("keeps text displayed in a read-only table searchable", () => {
    const source = "| Name |\n| --- |\n| **Value** |";
    const state = documentState(source, visualFormatting);
    expect(findVisibleMatches(state, "Value")).toEqual([{ from: source.indexOf("Value"), to: source.indexOf("Value") + 5 }]);
    expect(findVisibleMatches(state, "---")).toEqual([]);
    expect(findVisibleMatches(state, "**")).toEqual([]);
  });

  it("does not expose a hidden destination late in a long document", () => {
    const source = `${"ordinary text\n".repeat(1_000)}[site](https://example.com) example`;
    const state = documentState(source, visualFormatting);
    expect(findVisibleMatches(state, "example")).toEqual([{ from: source.length - 7, to: source.length }]);
  });

  it("does not search a link destination inside the table preview", () => {
    const source = "| Link | Note |\n| --- | --- |\n| [site](https://example.com) | example |";
    const state = documentState(source, visualFormatting);
    expect(findVisibleMatches(state, "example")).toEqual([{ from: source.lastIndexOf("example"), to: source.lastIndexOf("example") + 7 }]);
  });
});
