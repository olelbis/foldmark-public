// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { documentState, rawSource } from "./document";
import { visualFormatting } from "./visual";

/** Read source text still replaced in Visual mode. */
function hiddenText(state: ReturnType<typeof documentState>): string[] {
  const result: string[] = [];
  state.field(visualFormatting).hidden.between(0, state.doc.length, (from, to) => {
    result.push(state.doc.sliceString(from, to));
  });
  return result;
}

describe("reveal syntax at the caret prototype", () => {
  it("shows both emphasis delimiters at the caret and hides them again on departure", () => {
    const source = "Before **bold** after";
    const initial = documentState(source, visualFormatting);
    const inside = initial.update({ selection: { anchor: source.indexOf("bold") + 1 } }).state;
    expect(hiddenText(initial)).toEqual(["**", "**"]);
    expect(hiddenText(inside)).toEqual([]);
    const outside = inside.update({ selection: { anchor: source.length } }).state;
    expect(hiddenText(outside)).toEqual(["**", "**"]);
    expect(outside.field(rawSource)).toBe(source);
  });

  it("reveals link brackets and destination but retains hidden block markers", () => {
    const source = "> [guide](https://example.com)";
    const initial = documentState(source, visualFormatting);
    const inside = initial.update({ selection: { anchor: source.indexOf("guide") + 2 } }).state;
    expect(hiddenText(initial)).toEqual(["> ", "[", "](https://example.com)"]);
    expect(hiddenText(inside)).toEqual(["> "]);
  });

  it("hides angle autolink delimiters until the caret enters and keeps source intact", () => {
    const source = "See <reader@example.com> now";
    const initial = documentState(source, visualFormatting);
    expect(hiddenText(initial)).toEqual(["<", ">"]);
    const inside = initial.update({ selection: { anchor: source.indexOf("reader") + 2 } }).state;
    expect(hiddenText(inside)).toEqual([]);
    expect(inside.field(rawSource)).toBe(source);
  });

  it("keeps one link across a soft line break in its label", () => {
    const source = "Before [wo\nrd](Https://localhost) after";
    const initial = documentState(source, visualFormatting);
    const inside = initial.update({ selection: { anchor: source.indexOf("rd") + 1 } }).state;
    expect(hiddenText(initial)).toEqual(["[", "](Https://localhost)"]);
    expect(hiddenText(inside)).toEqual([]);
    expect(inside.field(rawSource)).toBe(source);
  });

  it("keeps the second quote marker hidden inside a strong run spanning two lines", () => {
    const source = "> **bold\n> text**";
    const initial = documentState(source, visualFormatting);
    const inside = initial.update({ selection: { anchor: source.indexOf("text") + 1 } }).state;
    expect(hiddenText(inside)).toEqual(["> ", "> "]);
    expect(inside.field(rawSource)).toBe(source);
  });

  it("reuses the full projection on a caret move", () => {
    const source = "Start **bold** end";
    const initial = documentState(source, visualFormatting);
    const moved = initial.update({ selection: { anchor: source.indexOf("bold") } }).state;
    expect(moved.field(visualFormatting).base).toBe(initial.field(visualFormatting).base);
  });

  it("reveals a construct at either caret edge and across a selection", () => {
    const source = "a *word* b";
    const initial = documentState(source, visualFormatting);
    for (const selection of [
      { anchor: source.indexOf("*word") },
      { anchor: source.indexOf("word*") + "word*".length },
      { anchor: source.indexOf("word"), head: source.indexOf("word") + 2 },
    ]) {
      const state = initial.update({ selection }).state;
      expect(hiddenText(state), JSON.stringify(selection)).not.toContain("*");
    }
  });
});
