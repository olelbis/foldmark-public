// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { documentState } from "./document";
import { setHeading, toggleList } from "./commands";
import { visualFormatting } from "./visual";

function editor(source: string, anchor: number, head = anchor): EditorView {
  const state = documentState(source, visualFormatting).update({ selection: { anchor, head } }).state;
  return new EditorView({ state, parent: document.createElement("div") });
}

describe("mixed Visual block commands", () => {
  it("removes a Setext underline when returning to paragraph and restores it with Undo", () => {
    const source = "Title\n=====\n\nNext";
    const view = editor(source, 2);
    try {
      setHeading(view, 0);
      expect(view.state.doc.toString()).toBe("Title\n\nNext");
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });

  it("converts a Setext heading to ATX without leaving the old underline", () => {
    const source = "Title\n-----\n\nNext";
    const view = editor(source, 2);
    try {
      setHeading(view, 2);
      expect(view.state.doc.toString()).toBe("## Title\n\nNext");
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });

  it.each([
    ["> *quoted*\n> Next", "## *quoted*\n> Next"],
    ["- [x] Task\n- Next", "## Task\n- Next"],
    ["  - Nested\n- Next", "## Nested\n- Next"],
  ])("converts the active quote or list item into a heading", (source, expected) => {
    const word = source.startsWith(">") ? "quoted" : source.includes("Task") ? "Task" : "Nested";
    const view = editor(source, source.indexOf(word));
    try {
      setHeading(view, 2);
      expect(view.state.doc.toString()).toBe(expected);
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });

  it("applies Bullet to every selected nonblank line as one undoable edit", () => {
    const source = "First\nSecond\n\nThird";
    const view = editor(source, 0, source.indexOf("\n\n"));
    try {
      toggleList(view);
      expect(view.state.doc.toString()).toBe("- First\n- Second\n\nThird");
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });
});
