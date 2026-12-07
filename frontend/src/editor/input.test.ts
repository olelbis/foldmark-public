// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { undo, redo, defaultKeymap } from "@codemirror/commands";
import { EditorView, keymap, runScopeHandlers } from "@codemirror/view";
import { EditorSelection, EditorState } from "@codemirror/state";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { documentState, rawSource } from "./document";
import { visualInput } from "./input";
import { quoteClipboardRange } from "./clipboard";
import { backspaceBeforeInlineFormat, backspaceJoinQuotedLine, boundaryInput, enterWithinQuotedItalic } from "./inline-edit";
import { backspaceAtBlockBoundary, backspaceBeforeListText, clearEmptyListItem, compactListEnter, enterAtFenceBoundary, enterBeforeBlockText, isCodeFenceGap, typeAfterClosingFence } from "./block-edit";
import { visualFormatting } from "./visual";
import { formatInline, toggleQuote } from "./commands";

describe("horizontal rule boundaries in Visual", () => {
  const source = "Plain text before.\n\n---\n\nPlain text after.\n\n**bold word**";

  for (const event of ["input.paste", "move.drop"]) {
    it(`keeps a standalone rule after ${event} into its preceding gap`, () => {
      const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {})]), parent: document.body });
      try {
        const gap = source.indexOf("\n\n---") + 1;
        const original = source.indexOf("**bold word**");
        const changes = event === "move.drop"
          ? [{ from: gap, insert: "**bold word**" }, { from: original, to: original + "**bold word**".length }]
          : [{ from: gap, insert: "**bold word**" }];
        view.dispatch({ changes, userEvent: event });
        expect(view.state.doc.toString()).toContain("Plain text before.\n**bold word**\n\n---");
        ensureSyntaxTree(view.state, view.state.doc.length, 100);
        let rules = 0;
        syntaxTree(view.state).iterate({ enter(node) { if (node.name === "HorizontalRule") { rules += 1; } } });
        expect(rules).toBe(1);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
        expect(redo(view)).toBe(true);
        expect(view.state.doc.toString()).toContain("**bold word**\n\n---");
      } finally { view.destroy(); }
    });
  }

  it("does not rewrite an intentional Setext heading", () => {
    const original = "Heading\n---\n\nNext";
    const view = new EditorView({ state: documentState(original, [visualFormatting, visualInput(() => {})]), parent: document.body });
    try {
      view.dispatch({ changes: { from: 0, insert: "New " }, userEvent: "input.paste" });
      expect(view.state.field(rawSource)).toBe("New Heading\n---\n\nNext");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(original);
    } finally { view.destroy(); }
  });

  it("preserves BOM and CRLF bytes through paste and Undo", () => {
    const original = "\ufeffBefore\r\n\r\n---\r\n\r\nAfter";
    const view = new EditorView({ state: documentState(original, [visualFormatting, visualInput(() => {})]), parent: document.body });
    try {
      const gap = view.state.doc.toString().indexOf("\n\n---") + 1;
      view.dispatch({ changes: { from: gap, insert: "Pasted" }, userEvent: "input.paste" });
      expect(view.state.field(rawSource)).toBe("\ufeffBefore\r\nPasted\r\n\r\n---\r\n\r\nAfter");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(original);
    } finally { view.destroy(); }
  });

  it("changes only the targeted gap when two rules surround formatted paragraphs", () => {
    const original = "*Intro*\n\n---\n\n**Middle**\n\n---\n\nEnd";
    const view = new EditorView({ state: documentState(original, [visualFormatting, visualInput(() => {})]), parent: document.body });
    try {
      const secondGap = original.lastIndexOf("\n\n---") + 1;
      view.dispatch({ changes: { from: secondGap, insert: "[Link](https://example.com)" }, userEvent: "input.paste" });
      expect(view.state.field(rawSource)).toBe("*Intro*\n\n---\n\n**Middle**\n[Link](https://example.com)\n\n---\n\nEnd");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(original);
    } finally { view.destroy(); }
  });
});

describe("compact list Enter", () => {
  it("clears an empty deeply indented task and returns to the start of its line", () => {
    const original = "- Draft the outline\n  - [ ] Check references\n  - [ ] hhjhjh\n    - [ ] hjjhjh\n          - [ ] \n- ooo\n- Review the text";
    const view = new EditorView({ state: documentState(original), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: view.state.doc.line(5).to } });
      expect(clearEmptyListItem(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("- Draft the outline\n  - [ ] Check references\n  - [ ] hhjhjh\n    - [ ] hjjhjh\n\n- ooo\n- Review the text");
      expect(view.state.selection.main.head).toBe(view.state.doc.line(5).from);
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(original);
    } finally { view.destroy(); }
  });

  it("leaves a task-like line in fenced code untouched", () => {
    const view = new EditorView({ state: documentState("```md\n- Parent\n  - [ ] \n```"), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: view.state.doc.line(3).to } });
      expect(clearEmptyListItem(view)).toBe(false);
      expect(view.state.doc.line(3).text).toBe("  - [ ] ");
    } finally { view.destroy(); }
  });

  it("does not clear a populated list item", () => {
    const source = "- [ ] Keep this task";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.length } });
      expect(clearEmptyListItem(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  for (const marker of ["- ", "- [ ] "]) {
    it(`exits an empty nested ${marker.trim()} in one undoable step`, () => {
      const original = `- Parent\r\n  ${marker}Child\n  ${marker}`;
      const view = new EditorView({ state: documentState(original), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: view.state.doc.length } });
        expect(compactListEnter(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`- Parent\r\n  ${marker}Child\n`);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(original);
        expect(redo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`- Parent\r\n  ${marker}Child\n`);
      } finally { view.destroy(); }
    });
  }

  it("continues a nonempty item through the existing Markdown command", () => {
    const view = new EditorView({ state: documentState("- First"), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: view.state.doc.length } });
      expect(compactListEnter(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("- First\n- ");
    } finally { view.destroy(); }
  });

  it("continues a parent after its nested subtree in one undoable edit", () => {
    for (const parent of ["- Parent", "- [x] Parent"]) {
      const original = `${parent}\n  - [ ] Child\n    - [ ] Grandchild\n- Neighbor`;
      const view = new EditorView({ state: documentState(original), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: view.state.doc.line(1).to } });
        expect(compactListEnter(view)).toBe(true);
        const expected = `${parent}\n  - [ ] Child\n    - [ ] Grandchild\n${parent.startsWith("- [x]") ? "- [ ] " : "- "}\n- Neighbor`;
        expect(view.state.field(rawSource)).toBe(expected);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(original);
      } finally { view.destroy(); }
    }
  });

  it("leaves list-looking text inside a fenced code block to normal input", () => {
    const view = new EditorView({ state: documentState("```md\n  - \n```"), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: view.state.doc.line(2).to } });
      expect(compactListEnter(view)).toBe(false);
      expect(view.state.doc.line(2).text).toBe("  - ");
      expect(view.state.doc.lines).toBe(3);
    } finally { view.destroy(); }
  });
});

describe("Visual Backspace at a populated list item", () => {
  it("turns a task into a bullet, then leaves a separate paragraph after a quote", () => {
    const original = "> *After*\n- [ ] Task";
    const view = new EditorView({ state: documentState(original, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: original.indexOf("Task") } });
      expect(backspaceBeforeListText(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *After*\n- Task");
      expect(backspaceBeforeListText(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *After*\n\nTask");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *After*\n- Task");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(original);
    } finally { view.destroy(); }
  });

  it("leaves list-looking code untouched", () => {
    const source = "```md\n- [ ] Task\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("Task") } });
      expect(backspaceBeforeListText(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("does not remove a task marker while editing its text", () => {
    const source = "- [ ] Task";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.length } });
      expect(backspaceBeforeListText(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });
});

describe("quoted clipboard selection", () => {
  it("carries the quote marker only for a complete visible line", () => {
    const source = "> Before *italic* and **bold** after.";
    const state = documentState(source, visualFormatting);
    const full = EditorSelection.range(source.indexOf("Before"), source.length);
    const partial = EditorSelection.range(source.indexOf("Before"), source.indexOf("italic"));
    expect(quoteClipboardRange(state, full).from).toBe(0);
    expect(quoteClipboardRange(state, full).to).toBe(source.length);
    expect(quoteClipboardRange(state, partial)).toBe(partial);
  });
});

it("places DOM input after a hidden quote prefix without editing its marker", () => {
  const source = "> Hello";
  const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {})]), parent: document.body });
  try {
    const handled = view.state.facet(EditorView.inputHandler).some((handler) =>
      handler(view, 0, 0, "x", () => view.state.update({ changes: { from: 0, insert: "x" } })));
    expect(handled).toBe(true);
    expect(view.state.field(rawSource)).toBe("> xHello");
    expect(undo(view)).toBe(true);
    expect(view.state.field(rawSource)).toBe(source);
  } finally { view.destroy(); }
});

it("routes Visual Tab and Shift-Tab through the accepted single-item indent command", () => {
  const source = "- Parent\n- [ ] Task";
  const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {})]), parent: document.body });
  try {
    view.dispatch({ selection: { anchor: source.indexOf("Task") } });
    expect(runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Tab" }), "editor")).toBe(true);
    expect(view.state.field(rawSource)).toBe("- Parent\n  - [ ] Task");
    expect(runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Tab", shiftKey: true }), "editor")).toBe(true);
    expect(view.state.field(rawSource)).toBe(source);
  } finally { view.destroy(); }
});

describe("Visual Backspace at hidden syntax boundaries", () => {
  it("unwraps a struck word at its opening delimiter without leaving loose tildes", () => {
    const source = "A ~~word~~ after";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("word") } });
      expect(backspaceBeforeInlineFormat(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("A word after");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("removes a complete adjacent bold-italic run without leaving opener stars", () => {
    const source = "> ***r*****mi**\n> da";
    const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {})]), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("r") + 1 } });
      expect(runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Backspace" }), "editor")).toBe(true);
      expect(view.state.field(rawSource)).toBe("> **mi**\n> da");
    } finally { view.destroy(); }
  });

  it("deletes the preceding visible formatted letter before joining another quote line", () => {
    const source = "> *re*\n> *m*\n> ida";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("ida") } });
      expect(backspaceJoinQuotedLine(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *re*\n> *m*ida");
      expect(backspaceJoinQuotedLine(view)).toBe(false);
      expect(backspaceBeforeInlineFormat(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *re*\n> ida");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *re*\n> *m*ida");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("coalesces matching quoted styles when Backspace starts on the formatted line", () => {
    const source = "> *re*\n> *mi*";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("mi") } });
      expect(backspaceJoinQuotedLine(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *remi*");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  for (const [name, first, second] of [
    ["bold", "**re**", "**m**"],
    ["bold italic", "***re***", "***m***"],
    ["inline code", "`re`", "`m`"],
    ["link", "[re](https://example.com)", "[m](https://example.com)"],
  ] as const) {
    it(`deletes the last visible quoted ${name} letter after joining plain text`, () => {
      const source = `> ${first}\n> ${second}\n> ida`;
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf("ida") } });
        expect(backspaceJoinQuotedLine(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`> ${first}\n> ${second}ida`);
        expect(backspaceJoinQuotedLine(view)).toBe(false);
        expect(backspaceBeforeInlineFormat(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`> ${first}\n> ida`);
      } finally { view.destroy(); }
    });
  }

  for (const [name, first, second] of [
    ["italic then bold", "*re*", "**m**"],
    ["bold then italic", "**re**", "*m*"],
    ["bold italic then bold", "***re***", "**m**"],
    ["inline code then italic", "`re`", "*m*"],
    ["link then bold", "[re](https://example.com)", "**m**"],
  ] as const) {
    it(`preserves ${name} when Backspace joins only the neighboring plain text`, () => {
      const source = `> ${first}\n> ${second}\n> ida`;
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf("ida") } });
        expect(backspaceJoinQuotedLine(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`> ${first}\n> ${second}ida`);
        expect(backspaceJoinQuotedLine(view)).toBe(false);
        expect(backspaceBeforeInlineFormat(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`> ${first}\n> ida`);
      } finally { view.destroy(); }
    });
  }

  for (const [first, second] of [
    ["before *re*", "*m*"],
    ["before ***re***", "**m**"],
    ["before [re](https://example.com)", "**m**"],
  ] as const) {
    it(`keeps the previous quoted text separate while deleting ${second}: ${first}`, () => {
      const source = `> ${first}\n> ${second}\n> ida`;
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf("ida") } });
        expect(backspaceJoinQuotedLine(view)).toBe(true);
        expect(backspaceJoinQuotedLine(view)).toBe(false);
        expect(backspaceBeforeInlineFormat(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`> ${first}\n> ida`);
      } finally { view.destroy(); }
    });
  }

  it("joins ordinary quoted text and remains undoable", () => {
    const source = "> re\n> mida";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("mida") } });
      expect(backspaceJoinQuotedLine(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> remida");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("does not delete a hidden closer after a plain preceding quote line", () => {
    const source = "> plain\n> *m*ida";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("*m*") + 3 } });
      expect(backspaceJoinQuotedLine(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  for (const [marker, source, expected] of [
    ["*", "> *rem*ida", "> *remida*"],
    ["**", "> **rem**ida", "> **remida**"],
  ] as const) {
    it(`extends adjacent ${marker} formatting instead of creating touching delimiters`, () => {
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        const start = source.indexOf("ida");
        view.dispatch({ selection: { anchor: start, head: start + 3 } });
        expect(formatInline(view, marker)).toBe(true);
        expect(view.state.field(rawSource)).toBe(expected);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
      } finally { view.destroy(); }
    });
  }

  it("does not alter a read-only document through any boundary command", () => {
    const source = "> *After*\n\n- [ ] Task\n\n[guide](https://example.com)";
    const view = new EditorView({ state: documentState(source, [visualFormatting, EditorState.readOnly.of(true)]), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("Task") } });
      expect(clearEmptyListItem(view)).toBe(false);
      expect(backspaceBeforeListText(view)).toBe(false);
      expect(backspaceBeforeInlineFormat(view)).toBe(false);
      expect(backspaceAtBlockBoundary(view)).toBe(false);
      expect(compactListEnter(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("keeps the separator that prevents a former task from joining a quote", () => {
    const source = "> *After*\n\nTask";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("Task") } });
      expect(backspaceAtBlockBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("can remove italic and quote formatting separately after the boundary", () => {
    const source = "> *After*\n\nTask";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("After"), head: source.indexOf("After") + 5 } });
      expect(formatInline(view, "*")).toBe(true);
      expect(view.state.field(rawSource)).toBe("> After\n\nTask");
      view.dispatch({ selection: { anchor: view.state.doc.toString().indexOf("After") + 1 } });
      toggleQuote(view);
      expect(view.state.field(rawSource)).toBe("After\n\nTask");
    } finally { view.destroy(); }
  });

  it("unwraps a link in one undoable step instead of deleting its hidden bracket", () => {
    const source = "Before [guide](https://example.com) after";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("guide") } });
      expect(backspaceBeforeInlineFormat(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("Before guide after");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  for (const [name, first, second] of [
    ["italic", "*r*", "**mi**"],
    ["bold", "**r**", "*mi*"],
    ["bold italic", "***r***", "**mi**"],
    ["link", "[r](https://example.com)", "**mi**"],
  ] as const) {
    it(`removes the last visible ${name} character with its empty markers`, () => {
      const source = `> ${first}${second}\n> da`;
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf("r") + 1 } });
        expect(backspaceBeforeInlineFormat(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`> ${second}\n> da`);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
      } finally { view.destroy(); }
    });
  }

  it("deletes the preceding visible grapheme at two touching inline runs", () => {
    const source = "> *re***mi**\n> da";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("mi") } });
      expect(backspaceBeforeInlineFormat(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *r***mi**\n> da");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  for (const [source, visible, plain] of [
    ["**bold** after", "bold", "bold after"],
    ["*italic* after", "italic", "italic after"],
    ["`code` after", "code", "code after"],
  ] as const) {
    it(`unwraps ${source} without leaving its closing marker`, () => {
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf(visible) } });
        expect(backspaceBeforeInlineFormat(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(plain);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
      } finally { view.destroy(); }
    });
  }

  it("leaves an ordinary word unchanged when there is no hidden opener", () => {
    const view = new EditorView({ state: documentState("plain text", visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: 0 } });
      expect(backspaceBeforeInlineFormat(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe("plain text");
    } finally { view.destroy(); }
  });

  it("keeps neighboring code fences on separate lines", () => {
    const source = "```go\nfirst()\n\n\n```\n```js\nsecond()\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("```js") } });
      expect(backspaceAtBlockBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      view.dispatch({ selection: { anchor: source.indexOf("```", source.indexOf("first()")) + 3 } });
      expect(backspaceAtBlockBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("```go\nfirst()\n\n```\n```js\nsecond()\n```");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("inserts a plain separator after a closing fence beside ordinary text", () => {
    const source = "```go\nfirst()\n```\nparagraph";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("```", source.indexOf("first()")) + 3 } });
      expect(enterAtFenceBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("```go\nfirst()\n```\n\nparagraph");
      expect(view.state.doc.lineAt(view.state.selection.main.head).text).toBe("");
      expect(backspaceAtBlockBoundary(view)).toBe(true);
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("keeps the blank separator between two fenced blocks non-editable in Visual", () => {
    const source = "```go\nfirst()\n```\n\n```python\nsecond()\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      const gap = view.state.doc.line(4);
      view.dispatch({ selection: { anchor: gap.from } });
      expect(isCodeFenceGap(view.state, gap.from)).toBe(true);
      expect(backspaceAtBlockBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      view.dispatch({ selection: { anchor: view.state.doc.line(3).to } });
      expect(enterAtFenceBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      expect(isCodeFenceGap(view.state, view.state.doc.line(2).from)).toBe(false);
    } finally { view.destroy(); }
  });

  it("keeps adjacent fences separate at both Enter boundaries", () => {
    const source = "```go\nfirst()\n```\n```python\nsecond()\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      const closing = view.state.doc.line(3);
      const opening = view.state.doc.line(4);
      expect(isCodeFenceGap(view.state, closing.to)).toBe(false);
      view.dispatch({ selection: { anchor: closing.to } });
      expect(enterAtFenceBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      view.dispatch({ selection: { anchor: opening.from } });
      expect(enterAtFenceBoundary(view)).toBe(true);
      expect(backspaceAtBlockBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("protects every pre-existing blank line between two parsed code blocks", () => {
    const source = "```go\nfirst()\n```\n\n\n```python\nsecond()\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      for (const number of [4, 5]) {
        const gap = view.state.doc.line(number);
        expect(isCodeFenceGap(view.state, gap.from)).toBe(true);
        view.dispatch({ selection: { anchor: gap.from } });
        expect(enterAtFenceBoundary(view)).toBe(true);
        expect(backspaceAtBlockBoundary(view)).toBe(true);
      }
      view.dispatch({ selection: { anchor: view.state.doc.line(6).from } });
      expect(enterAtFenceBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("starts a plain paragraph when typing on a closing fence", () => {
    const source = "```go\nfirst()\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.length } });
      expect(typeAfterClosingFence(view, "new text")).toBe(true);
      expect(view.state.field(rawSource)).toBe("```go\nfirst()\n```\nnew text");
      expect(view.state.selection.main.head).toBe(view.state.doc.length);
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });

  it("keeps Backspace at the start of ordinary text below code from erasing the fence", () => {
    const source = "```go\nfirst()\n```\nAfter";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: view.state.doc.line(4).from } });
      expect(backspaceAtBlockBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      view.dispatch({ selection: { anchor: view.state.doc.line(4).from + 2 } });
      expect(backspaceAtBlockBoundary(view)).toBe(false);
    } finally { view.destroy(); }
  });

  it("does not freeze ordinary blank lines or fence-like plain text", () => {
    for (const source of ["Before\n\nAfter", "text ```\n\n``` fake", "```go\nfirst()\n```\n\nAfter"]) {
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        const line = Array.from({ length: view.state.doc.lines }, (_, index) => view.state.doc.line(index + 1)).find((candidate) => candidate.text === "")!;
        expect(isCodeFenceGap(view.state, line.from)).toBe(false);
        view.dispatch({ selection: { anchor: line.from } });
        expect(enterAtFenceBoundary(view)).toBe(false);
      } finally { view.destroy(); }
    }
  });


  it("inserts a plain line before an opening fence beside ordinary text", () => {
    const source = "Before\n```python\nsecond()\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("```python") } });
      expect(enterAtFenceBoundary(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("Before\n\n```python\nsecond()\n```");
    } finally { view.destroy(); }
  });

  it("leaves Enter inside code content to ordinary editing", () => {
    const source = "```go\nfirst()\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("first") + 2 } });
      expect(enterAtFenceBoundary(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });
});

describe("Visual Enter at quoted and task text", () => {
  for (const [source, caret, expected] of [
    ["# **Bold** and *italic text*", "text", "# **Bold** and *italic*\n*text*"],
    ["> **Bold** and *italic text*", "text", "> **Bold** and *italic*\n> *text*"],
    ["- [x] **Bold** and *italic text*", "text", "- [x] **Bold** and *italic*\n- [ ] *text*"],
    ["1. *Italic* and **bold text**", "text", "1. *Italic* and **bold**\n2. **text**"],
    ["> 3. *Italic* and **bold text**", "text", "> 3. *Italic* and **bold**\n> 4. **text**"],
    ["- Parent\n  4) *Italic* and **bold text**", "text", "- Parent\n  4) *Italic* and **bold**\n  5) **text**"],
    ["> ***bold italic text***", "text", "> ***bold italic***\n> ***text***"],
  ] as const) {
    it(`keeps mixed styles and block structure when Enter splits ${source}`, () => {
      const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {}), keymap.of(defaultKeymap)]), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf(caret) } });
        expect(runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Enter" }), "editor")).toBe(true);
        expect(view.state.field(rawSource)).toBe(expected);
        expect(visible(view.state.doc.toString())).not.toContain("*");
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
        expect(redo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(expected);
      } finally { view.destroy(); }
    });
  }

  for (const [source, expected] of [
    ["> *italic* **bold**", "> *italic*\n> **bold**"],
    ["- *italic* **bold**", "- *italic*\n- **bold**"],
  ] as const) {
    it(`keeps adjacent complete styles when Enter precedes bold in ${source}`, () => {
      const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {}), keymap.of(defaultKeymap)]), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf("**bold") } });
        expect(runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Enter" }), "editor")).toBe(true);
        expect(view.state.field(rawSource)).toBe(expected);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
      } finally { view.destroy(); }
    });
  }

  it("preserves BOM and CRLF when splitting mixed styles in an ordered quote", () => {
    const source = "\ufeffIntro\r\n\r\n> 7. *Italic* and **bold text**\r\nOutro";
    const expected = "\ufeffIntro\r\n\r\n> 7. *Italic* and **bold**\r\n> 8. **text**\r\nOutro";
    const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {}), keymap.of(defaultKeymap)]), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: view.state.doc.toString().indexOf("text") } });
      expect(runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Enter" }), "editor")).toBe(true);
      expect(view.state.field(rawSource)).toBe(expected);
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      expect(redo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(expected);
    } finally { view.destroy(); }
  });

  for (const [source, word, expected] of [
    ["# **bold title**", "title", "# **bold**\n**title**"],
    ["- *ital text*", "text", "- *ital*\n- *text*"],
    ["> *ital text*", "text", "> *ital*\n> *text*"],
    ["***bold text***", "text", "***bold***\n***text***"],
  ] as const) {
    it(`splits ${source} into two complete formatted lines`, () => {
      const view = new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {}), keymap.of(defaultKeymap)]), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf(word) } });
        expect(runScopeHandlers(view, new KeyboardEvent("keydown", { key: "Enter" }), "editor")).toBe(true);
        expect(view.state.field(rawSource)).toBe(expected);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
      } finally { view.destroy(); }
    });
  }

  for (const source of ["> *After*", "- [x] Task", "- [ ] Task"]) {
    it(`puts a plain line before ${source} without leaving its markup behind`, () => {
      const word = source.includes("Task") ? "Task" : "After";
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.indexOf(word) } });
        expect(enterBeforeBlockText(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(`\n${source}`);
        expect(view.state.selection.main.head).toBe(0);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
      } finally { view.destroy(); }
    });
  }

  it("keeps both halves of a split italic word inside the quote", () => {
    const source = "> *remida*";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("mida") } });
      expect(enterWithinQuotedItalic(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *re*\n> *mida*");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      expect(redo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> *re*\n> *mida*");
    } finally { view.destroy(); }
  });

  it("splits underscored quote text without changing neighboring plain words", () => {
    const source = "> Hello _remida_ later";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("mida") } });
      expect(enterWithinQuotedItalic(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("> Hello _re_\n> _mida_ later");
    } finally { view.destroy(); }
  });

  it("does not add italic markers to an ordinary quote or edit a read-only quote", () => {
    const plain = "> remida";
    const view = new EditorView({ state: documentState(plain, visualFormatting), parent: document.body });
    const readOnly = new EditorView({ state: documentState("> *remida*", [visualFormatting, EditorState.readOnly.of(true)]), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: plain.indexOf("mida") } });
      expect(enterWithinQuotedItalic(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe(plain);
      readOnly.dispatch({ selection: { anchor: 6 } });
      expect(enterWithinQuotedItalic(readOnly)).toBe(false);
      expect(readOnly.state.field(rawSource)).toBe("> *remida*");
    } finally { view.destroy(); readOnly.destroy(); }
  });

  it("leaves Enter in the middle of plain quote and task text to normal editing", () => {
    for (const source of ["remida", "> remida", "- [x] Task"]) {
      const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
      try {
        view.dispatch({ selection: { anchor: source.length - 2 } });
        expect(enterBeforeBlockText(view)).toBe(false);
        expect(enterWithinQuotedItalic(view)).toBe(false);
        expect(view.state.field(rawSource)).toBe(source);
      } finally { view.destroy(); }
    }
  });

  it("does not rewrite selected quote text or a code fence", () => {
    const source = "> *remida*\n```md\n> *literal*\n```";
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
    try {
      view.dispatch({ selection: { anchor: source.indexOf("remida"), head: source.indexOf("remida") + 2 } });
      expect(enterBeforeBlockText(view)).toBe(false);
      expect(enterWithinQuotedItalic(view)).toBe(false);
      view.dispatch({ selection: { anchor: source.indexOf("literal") + 2 } });
      expect(enterWithinQuotedItalic(view)).toBe(false);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  });
});

/** Read only the visible text by removing parser-owned hidden ranges from the projection. */
function visible(source: string): string {
  const state = documentState(source, visualFormatting);
  const ranges: { from: number; to: number }[] = [];
  state.field(visualFormatting).hidden.between(0, state.doc.length, (from, to) => { ranges.push({ from, to }); });
  let text = source;
  for (const range of ranges.reverse()) { text = text.slice(0, range.from) + text.slice(range.to); }
  return text;
}

describe("visual whitespace at inline boundaries", () => {
  for (const edge of ["before", "after"] as const) {
    it(`keeps a link whole when adding whitespace ${edge} its visible label`, () => {
      const wrapped = "[word](https://example.com)";
      const source = `A ${wrapped} end`;
      const state = documentState(source);
      const position = source.indexOf("word") + (edge === "after" ? 4 : 0);
      const changed = state.update(boundaryInput(state, position, position, " ")!).state;
      expect(changed.field(rawSource)).toBe(source.replace(wrapped, edge === "before" ? ` ${wrapped}` : `${wrapped} `));
      expect(visible(changed.doc.toString())).toBe(edge === "before" ? "A  word end" : "A word  end");
    });
  }

  for (const wrapped of ["**word**", "*word*", "~~word~~", "__word__", "_word_", "***word***", "**_word_**"]) {
    for (const edge of ["before", "after"] as const) {
      it(`keeps ${wrapped} valid when adding space ${edge}`, () => {
        const original = `A ${wrapped} end\r\nUntouched\n`;
        let state = documentState(original);
        const start = state.doc.toString().indexOf("word");
        const position = start + (edge === "after" ? 4 : 0);
        const change = boundaryInput(state, position, position, " ");
        expect(change).toBeDefined();
        state = state.update(change!).state;
        const expected = original.replace(wrapped, edge === "before" ? ` ${wrapped}` : `${wrapped} `);
        expect(state.field(rawSource)).toBe(expected);
        expect(visible(state.doc.toString())).toBe(edge === "before" ? "A  word end\nUntouched\n" : "A word  end\nUntouched\n");
      });
    }
  }

  it("keeps newlines outside opening and closing delimiters, including the reported paragraph", () => {
    for (const wrapped of ["**word**", "*word*", "~~word~~", "***word***"]) {
      for (const side of ["before", "after"]) {
        const source = `Una ${wrapped}, e altro.`;
        const state = documentState(source);
        const position = source.indexOf("word") + (side === "after" ? 4 : 0);
        const result = state.update(boundaryInput(state, position, position, "\r\n")!).state;
        const expected = source.replace(wrapped, side === "before" ? `\n${wrapped}` : `${wrapped}\n`);
        expect(result.doc.toString()).toBe(expected);
        expect(visible(result.doc.toString())).toBe(side === "before" ? "Una \nword, e altro." : "Una word\n, e altro.");
      }
    }
  });

  it("keeps pasted boundary spaces outside the complete selected format", () => {
    for (const wrapped of ["**word**", "~~word~~", "***word***", "**_word_**"]) {
      const state = documentState(wrapped);
      const from = wrapped.indexOf("word");
      const changed = state.update(boundaryInput(state, from, from + 4, " 新しい ")!).state;
      expect(visible(changed.doc.toString())).toBe(" 新しい ");
      expect(changed.doc.toString()).toContain(wrapped.replace("word", "新しい"));
      const spaces = state.update(boundaryInput(state, from, from + 4, "  ")!).state;
      expect(spaces.doc.toString()).toBe("  ");
    }
  });

  it("does not rewrite ordinary text, internal spaces, code, empty or multiline input", () => {
    const state = documentState("**two words** and `code`");
    expect(boundaryInput(state, 5, 5, " ")).toBeUndefined();
    expect(boundaryInput(state, 2, 2, "x")).toBeUndefined();
    expect(boundaryInput(state, 2, 2, "")).toBeUndefined();
    expect(boundaryInput(state, 2, 2, "a\nb")).toBeUndefined();
    expect(boundaryInput(state, 19, 19, " ")).toBeUndefined();
  });
});
