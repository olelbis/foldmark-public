// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { undo, redo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { documentState, rawSource } from "./document";
import { insertHardLineBreak } from "./breaks";
import { visualFormatting } from "./visual";

/** Edit disposable source through the same normalized/raw document state as the app. */
function edit(source: string, anchor: number): EditorView {
  const state = documentState(source, visualFormatting).update({ selection: { anchor } }).state;
  return new EditorView({ state, parent: document.createElement("div") });
}

describe("Visual hard line breaks", () => {
  it("keeps a new line inside one paragraph and restores exact BOM/CRLF on undo", () => {
    const source = "\ufeffBefore **bold** after\r\n\r\nNext";
    const view = edit(source, "Before **bold**".length);
    expect(insertHardLineBreak(view)).toBe(true);
    expect(view.state.field(rawSource)).toBe("\ufeffBefore **bold**  \r\n after\r\n\r\nNext");
    expect(view.state.doc.line(2).text).toBe(" after");
    expect(undo(view)).toBe(true);
    expect(view.state.field(rawSource)).toBe(source);
    expect(redo(view)).toBe(true);
    expect(view.state.field(rawSource)).toContain("bold**  \r\n after");
    view.destroy();
  });

  it.each([
    ["> Before", "> Before  \n> "],
    ["> > Before", "> > Before  \n> > "],
    ["- Before", "- Before  \n  "],
    ["1. Before", "1. Before  \n   "],
    ["- [x] Before", "- [x] Before  \n      "],
    ["> - Before", "> - Before  \n>   "],
  ])("continues %s without creating another block marker", (source, expected) => {
    const view = edit(source, source.length);
    insertHardLineBreak(view);
    expect(view.state.field(rawSource)).toBe(expected);
    expect(view.state.doc.lines).toBe(2);
    view.destroy();
  });

  it("keeps adjacent bold and a link parsed when breaking within their visible text", () => {
    const source = "Before **bold** and [guide](https://example.com)";
    for (const word of ["bold", "guide"]) {
      const view = edit(source, source.indexOf(word) + 2);
      insertHardLineBreak(view);
      const names: string[] = [];
      syntaxTree(view.state).iterate({ enter(node) { names.push(node.name); } });
      expect(names).toContain(word === "bold" ? "StrongEmphasis" : "Link");
      expect(view.state.field(rawSource)).toContain("  \n");
      expect(view.state.field(rawSource)).toContain("https://example.com");
      view.destroy();
    }
  });

  it("does not replace a selected phrase with a line break", () => {
    const source = "Keep this text";
    const view = edit(source, 5);
    view.dispatch({ selection: { anchor: 5, head: 9 } });
    insertHardLineBreak(view);
    expect(view.state.field(rawSource)).toBe(source);
    view.destroy();
  });

  it.each([
    "```go\nfirst()\n```",
    "`inline`",
    "| A |\n| - |\n| x |",
    "# Heading",
    "",
  ])("leaves unsupported code, table, heading or blank context unchanged: %s", (source) => {
    const position = source.includes("first") ? source.indexOf("first") + 2 :
      source.includes("inline") ? source.indexOf("inline") + 2 : source.length;
    const view = edit(source, position);
    insertHardLineBreak(view);
    expect(view.state.field(rawSource)).toBe(source);
    view.destroy();
  });
});
