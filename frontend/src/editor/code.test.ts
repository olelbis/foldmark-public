// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { undo, redo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { documentState, rawSource } from "./document";
import { applyCodeBlock, clipboardHasFormatting, codeBlockHasFormatting, codeBlockTarget } from "./code";
import { activeFormatting } from "./formatting";
import { visualFormatting } from "./visual";
import { formatInline, toggleList, toggleQuote, toggleTaskList } from "./commands";
import { selectionTouchesCode } from "./code";

/** Run the same command used by the toolbar against a disposable editor. */
function editor(source: string, anchor: number, head = anchor): EditorView {
  const state = documentState(source, visualFormatting).update({ selection: { anchor, head } }).state;
  return new EditorView({ state, parent: document.createElement("div") });
}

describe("fenced code editing", () => {
  it("distinguishes formatted clipboard content from ordinary code text", () => {
    expect(clipboardHasFormatting("**bold** and [guide](https://example.com)", "")).toBe(true);
    expect(clipboardHasFormatting("plain words", "<p><strong>plain words</strong></p>")).toBe(true);
    expect(clipboardHasFormatting("print('hello')", "")).toBe(false);
    expect(clipboardHasFormatting("", "")).toBe(false);
  });
  it("identifies formatted Visual lines but permits plain text and existing fences", () => {
    for (const [source, caretText, expected] of [
      ["> *remi*da", "remi", true],
      ["**bold** and [guide](https://example.com)", "bold", true],
      ["# Heading", "Heading", true],
      ["- [ ] Task", "Task", true],
      ["print('*literal*')", "literal", true],
      ["print('literal')", "literal", false],
      ["```go\nprint('*literal*')\n```", "literal", false],
    ] as const) {
      const view = editor(source, source.indexOf(caretText));
      try {
        expect(codeBlockHasFormatting(view.state, codeBlockTarget(view.state)), source).toBe(expected);
      } finally { view.destroy(); }
    }
  });

  it("wraps complete lines and preserves adjacent emphasis, link, quote, and task", () => {
    const source = "**Before** and [link](https://example.com)\n\nprint('*literal*')\n\n> After *quote*\n- [ ] Task";
    const start = source.indexOf("print");
    const view = editor(source, start, start + "print('*literal*')".length);
    applyCodeBlock(view, codeBlockTarget(view.state), "python");
    expect(view.state.field(rawSource)).toBe("**Before** and [link](https://example.com)\n\n```python\nprint('*literal*')\n```\n\n> After *quote*\n- [ ] Task");
    const output = view.state.doc.toString();
    const code = view.state.update({ selection: { anchor: output.indexOf("literal") } }).state;
    const before = view.state.update({ selection: { anchor: output.indexOf("Before") } }).state;
    const after = view.state.update({ selection: { anchor: output.indexOf("quote") } }).state;
    const task = view.state.update({ selection: { anchor: output.indexOf("Task") } }).state;
    expect(activeFormatting(code).code).toBe(true);
    expect(activeFormatting(code).italic).toBe(false);
    expect(activeFormatting(before).bold).toBe(true);
    expect(activeFormatting(before).code).toBe(false);
    expect(activeFormatting(after).quote).toBe(true);
    expect(activeFormatting(after).code).toBe(false);
    expect(activeFormatting(task).task).toBe(true);
    expect(activeFormatting(task).code).toBe(false);
    expect(undo(view)).toBe(true);
    expect(view.state.field(rawSource)).toBe(source);
    expect(redo(view)).toBe(true);
    expect(view.state.field(rawSource)).toBe(output);
    view.destroy();
  });

  it("uses a long enough fence when code contains backticks", () => {
    const source = "Before\n\nprint('```')\n\nAfter";
    const view = editor(source, source.indexOf("print"));
    applyCodeBlock(view, codeBlockTarget(view.state), "go");
    expect(view.state.doc.toString()).toContain("````go\nprint('```')\n````");
    view.destroy();
  });

  it("edits only the info string of an existing tilde fence", () => {
    const source = "*Before*\n\n~~~ts\n**literal**\n~~~\n\n**After**";
    const view = editor(source, source.indexOf("literal"));
    const target = codeBlockTarget(view.state);
    expect(target).toMatchObject({ language: "ts", fenced: true });
    applyCodeBlock(view, target, "typescript");
    expect(view.state.field(rawSource)).toBe(source.replace("~~~ts", "~~~typescript"));
    expect(undo(view)).toBe(true);
    expect(view.state.field(rawSource)).toBe(source);
    view.destroy();
  });

  it("keeps BOM and CRLF in source and rejects fence-breaking labels", () => {
    const source = "\ufeff**Before**\r\n\r\nbody\r\n\r\n*After*";
    const view = editor(source, source.indexOf("body") - 2);
    const target = codeBlockTarget(view.state);
    expect(() => applyCodeBlock(view, target, "go\n```bad")).toThrow();
    applyCodeBlock(view, target, "go");
    expect(view.state.field(rawSource)).toBe("\ufeff**Before**\r\n\r\n```go\r\nbody\r\n```\r\n\r\n*After*");
    view.destroy();
  });

  it("blocks formatting inside and across code while allowing adjacent paragraphs", () => {
    const source = "**Before**\n\n```go\n*literal*\n```\n\nAfter";
    const code = source.indexOf("literal");
    const view = editor(source, code);
    expect(selectionTouchesCode(view.state)).toBe(true);
    expect(formatInline(view, "**")).toBe(false);
    toggleList(view);
    toggleTaskList(view);
    toggleQuote(view);
    expect(view.state.field(rawSource)).toBe(source);
    view.dispatch({ selection: { anchor: source.indexOf("Before"), head: code + 3 } });
    expect(selectionTouchesCode(view.state)).toBe(true);
    expect(formatInline(view, "*")).toBe(false);
    expect(view.state.field(rawSource)).toBe(source);
    view.dispatch({ selection: { anchor: source.indexOf("After") } });
    expect(selectionTouchesCode(view.state)).toBe(false);
    view.dispatch({ selection: { anchor: source.indexOf("```", source.indexOf("literal")) + 3 } });
    expect(selectionTouchesCode(view.state)).toBe(true);
    expect(codeBlockTarget(view.state)).toMatchObject({ fenced: true, language: "go" });
    view.destroy();
  });
});
