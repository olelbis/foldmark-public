// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { redo, undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { indentListItem, linkTarget } from "./commands";
import { documentState } from "./document";
import { visualFormatting } from "./visual";

/** Create a disposable Visual editor with the caret in a named ordered item. */
function editor(source: string, label: string): EditorView {
  const anchor = source.indexOf(label) + 1;
  const state = documentState(source, visualFormatting).update({ selection: { anchor } }).state;
  return new EditorView({ state, parent: document.createElement("div") });
}

describe("ordered links in nested quotes", () => {
  it("nests an ordered linked item when equivalent quote depths use different marker spacing", () => {
    const source = "> > 10. [Parent](https://example.com/parent)\n>> 11. [Child](https://example.com/child)\n>>     1. [Grandchild](https://example.com/grandchild)\n> Tail";
    const nested = "> > 10. [Parent](https://example.com/parent)\n>>     11. [Child](https://example.com/child)\n>>         1. [Grandchild](https://example.com/grandchild)\n> Tail";
    const view = editor(source, "Child");
    try {
      expect(indentListItem(view, true)).toBe(true);
      expect(view.state.doc.toString()).toBe(nested);
      expect(linkTarget(view.state)).toMatchObject({ label: "Child", url: "https://example.com/child" });
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
      redo(view);
      expect(view.state.doc.toString()).toBe(nested);
      expect(indentListItem(view, false)).toBe(true);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });
});
