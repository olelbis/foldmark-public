// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { undo, redo, isolateHistory } from "@codemirror/commands";
import { documentState, rawSource } from "./document";
import { inlineDragRange } from "./drag";

/** Build a selection by visible text, without manually including hidden delimiters. */
function select(source: string, text: string, backwards = false) {
  const state = documentState(source);
  const from = state.doc.toString().indexOf(text);
  return state.update({ selection: { anchor: backwards ? from + text.length : from, head: backwards ? from : from + text.length } }).state;
}

describe("visual inline drag selection", () => {
  for (const wrapped of ["**word**", "*word*", "~~word~~", "__word__", "_word_", "***word***", "**_word_**", "`word`", "``word``", "[word](https://example.com)"]) {
    it(`carries the source delimiters for ${wrapped}`, () => {
      const state = select(`Before ${wrapped} after`, "word");
      const range = inlineDragRange(state);
      expect(state.sliceDoc(range.from, range.to)).toBe(wrapped);
    });
  }

  it("includes both independently formatted runs without changing intervening text", () => {
    const state = select("Before **bold** and *italic* after", "bold** and *italic");
    const range = inlineDragRange(state);
    expect(state.sliceDoc(range.from, range.to)).toBe("**bold** and *italic*");
  });

  it("keeps reverse selections and leaves plain/partial/cursor selections unchanged", () => {
    const backward = select("**word**", "word", true);
    expect(inlineDragRange(backward).anchor).toBe(8);
    expect(inlineDragRange(backward).head).toBe(0);
    for (const [source, text] of [["plain", "plain"], ["**word**", "or"], ["a * literal", "literal"], ["", ""]]) {
      const state = select(source!, text!);
      expect(inlineDragRange(state)).toEqual(state.selection.main);
    }
  });

  it("moves complete Unicode runs and preserves unrelated raw source through undo/redo", () => {
    const original = "Before **café 🦊** after\r\n::: untouched\n";
    let state = select(original, "café 🦊");
    const range = inlineDragRange(state);
    const target = state.doc.line(1).to;
    const moved = state.sliceDoc(range.from, range.to);
    state = state.update({ changes: [{ from: range.from, to: range.to }, { from: target, insert: ` ${moved}` }], userEvent: "move.drop", annotations: isolateHistory.of("full") }).state;
    expect(state.field(rawSource)).toBe("Before  after **café 🦊**\r\n::: untouched\n");
    const after = state.field(rawSource);
    expect(undo({ state, dispatch: tr => { state = tr.state; } })).toBe(true);
    expect(state.field(rawSource)).toBe(original);
    expect(redo({ state, dispatch: tr => { state = tr.state; } })).toBe(true);
    expect(state.field(rawSource)).toBe(after);
  });
});

describe("complete Visual task drag selection", () => {
  for (const marker of ["- [ ]", "* [x]", "+ [X]", "1. [ ]", "12) [x]"]) {
    it(`carries the list prefix for a complete ${marker} task in either direction`, () => {
      const task = `${marker} Task with **bold** text.`;
      for (const backwards of [false, true]) {
        const state = select(`Before\n\n${task}\n\nAfter`, task.slice(task.indexOf("[")), backwards);
        const range = inlineDragRange(state);
        expect(state.sliceDoc(range.from, range.to)).toBe(task);
        expect(range.anchor > range.head).toBe(backwards);
      }
    });
  }

  it("expands trailing inline markers before recognizing the complete task", () => {
    const state = select("- [ ] Task with **bold**", "[ ] Task with **bold");
    const range = inlineDragRange(state);
    expect(state.sliceDoc(range.from, range.to)).toBe("- [ ] Task with **bold**");
  });

  it("keeps a selected trailing newline and leaves an already included prefix unchanged", () => {
    const source = "- [ ] Task\n\nAfter";
    for (const text of ["[ ] Task\n", "- [ ] Task"]) {
      const state = select(source, text);
      const range = inlineDragRange(state);
      expect(state.sliceDoc(range.from, range.to)).toBe(text.startsWith("-") ? text : `- ${text}`);
    }
  });

  it("keeps indentation and descendants only when the complete nested item is selected", () => {
    const source = "- [ ] Parent\n  - [x] Child\n    - [ ] Grandchild\n- [ ] Sibling";
    for (const [text, expected] of [
      ["[x] Child\n    - [ ] Grandchild", "  - [x] Child\n    - [ ] Grandchild"],
      ["[ ] Parent\n  - [x] Child\n    - [ ] Grandchild", source.slice(0, source.lastIndexOf("\n"))],
    ]) {
      const state = select(source, text!);
      const range = inlineDragRange(state);
      expect(state.sliceDoc(range.from, range.to)).toBe(expected);
    }
    const partial = select(source, "[ ] Parent");
    expect(inlineDragRange(partial)).toEqual(partial.selection.main);
  });

  it("leaves partial tasks, label-only selections, literals and quoted prefixes alone", () => {
    for (const [source, text] of [
      ["- [ ] Task text", "[ ] Task"],
      ["- [ ] Task text", "Task text"],
      ["- [ ] Task text", "[ ]"],
      ["- [ ] Task text", ""],
      ["```md\n- [ ] Task text\n```", "[ ] Task text"],
      ["A literal [ ] Task text", "[ ] Task text"],
      ["> - [ ] Task text", "[ ] Task text"],
    ]) {
      const state = select(source!, text!);
      expect(inlineDragRange(state)).toEqual(state.selection.main);
    }
  });

  it("moves a complete Unicode task with BOM/CRLF and restores exact source through Undo/Redo", () => {
    const original = "\uFEFFBefore\r\n\r\n- [x] Café **🦊**\r\n\r\nTarget:\r\n\r\n::: unknown\n";
    let state = select(original, "[x] Café **🦊**");
    const range = inlineDragRange(state);
    const target = state.doc.toString().indexOf("Target:");
    const moved = state.sliceDoc(range.from, range.to);
    state = state.update({ changes: [{ from: range.from, to: range.to }, { from: target, insert: `${moved}\n\n` }], userEvent: "move.drop", annotations: isolateHistory.of("full") }).state;
    const after = state.field(rawSource);
    expect(after).toBe("\uFEFFBefore\r\n\r\n\r\n\r\n- [x] Café **🦊**\r\n\r\nTarget:\r\n\r\n::: unknown\n");
    expect(undo({ state, dispatch: tr => { state = tr.state; } })).toBe(true);
    expect(state.field(rawSource)).toBe(original);
    expect(redo({ state, dispatch: tr => { state = tr.state; } })).toBe(true);
    expect(state.field(rawSource)).toBe(after);
  });
});
