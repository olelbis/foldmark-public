// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { EditorSelection } from "@codemirror/state";
import { cursorCharLeft, cursorLineBoundaryBackward, redo, undo } from "@codemirror/commands";
import { EditorView, runScopeHandlers } from "@codemirror/view";
import { applyLink, applyReferenceLink, formatInline, linkTarget } from "./editor/commands";
import { rawSource } from "./editor/document";
import { visualFormatting } from "./editor/visual";
import { inlineDragRange } from "./editor/drag";
import { copyInline } from "./editor/clipboard";
import { Workspace } from "./ui/workspace";

const ports = { read: async () => new Uint8Array(), download: () => {}, confirmDiscard: () => true };

/** Run one acceptance case in an isolated Visual workspace. */
function withWorkspace(source: string, check: (workspace: Workspace) => void): void {
  const root = document.createElement("div");
  document.body.append(root);
  const workspace = new Workspace(root, ports);
  try {
    workspace.setMode(true);
    workspace.replaceDocument("review.md", source);
    check(workspace);
  } finally {
    workspace.destroy();
    root.remove();
  }
}

/** Select a raw-source range before exercising a Visual edit. */
function select(view: EditorView, anchor: number, head = anchor): void {
  view.dispatch({ selection: EditorSelection.range(anchor, head) });
}

/** Send a key through the installed editor handlers. */
function key(view: EditorView, name: string): void {
  runScopeHandlers(view, new KeyboardEvent("keydown", { key: name }), "editor");
}

/** Simulate one input-handler replacement without bypassing Visual safety rules. */
function type(view: EditorView, value: string): void {
  const { from, to } = view.state.selection.main;
  const handled = view.state.facet(EditorView.inputHandler).some((handler) =>
    handler(view, from, to, value, () => view.state.update({ changes: { from, to, insert: value }, userEvent: "input.type" })));
  if (!handled) {
    view.dispatch({ changes: { from, to, insert: value }, selection: { anchor: from + value.length }, userEvent: "input.type" });
  }
}

describe("source-safe Visual review contract", () => {
  it("projects escaped punctuation while preserving its Markdown source", () => withWorkspace(String.raw`Show \*literal\* and \[brackets\].`, (workspace) => {
    const source = workspace.source;
    const slash = source.indexOf("\\");
    let hidden = false;
    workspace.view.state.field(visualFormatting).base.hidden.between(slash, slash + 1, (from, to) => { hidden ||= from === slash && to === slash + 1; });
    expect(hidden).toBe(true);
    expect(workspace.source).toBe(source);
    select(workspace.view, slash + 1);
    let revealed = false;
    workspace.view.state.field(visualFormatting).hidden.between(slash, slash + 1, (from, to) => { revealed ||= from === slash && to === slash + 1; });
    expect(revealed).toBe(false);
    select(workspace.view, slash + 1, slash + 2);
    expect(inlineDragRange(workspace.view.state).from).toBe(slash);
  }));

  it("edits an escaped character as one source unit with Undo and Redo", () => withWorkspace(String.raw`A \* B`, (workspace) => {
    const view = workspace.view;
    select(view, 4);
    key(view, "Backspace");
    expect(workspace.source).toBe("A  B");
    expect(undo(view)).toBe(true);
    expect(workspace.source).toBe(String.raw`A \* B`);
    expect(redo(view)).toBe(true);
    expect(workspace.source).toBe("A  B");
    expect(undo(view)).toBe(true);
    select(view, 3, 4);
    type(view, "x");
    expect(workspace.source).toBe("A x B");
  }));

  it("deletes a displayed escape from either side and keeps source mode literal", () => withWorkspace(String.raw`\[label\] and \\`, (workspace) => {
    const view = workspace.view;
    select(view, 0);
    key(view, "Delete");
    expect(workspace.source).toBe(String.raw`label\] and \\`);
    expect(undo(view)).toBe(true);
    const closing = workspace.source.indexOf(String.raw`\]`) + 2;
    select(view, closing);
    key(view, "Backspace");
    expect(workspace.source).toBe(String.raw`\[label and \\`);
    workspace.setMode(false);
    expect(workspace.source).toBe(String.raw`\[label and \\`);
  }));

  it("copies and cuts a visible punctuation character with its source escape", () => withWorkspace(String.raw`A \* B`, (workspace) => {
    const view = workspace.view;
    const data = new Map<string, string>();
    const event = { clipboardData: {
      clearData: () => data.clear(),
      setData: (format: string, value: string) => data.set(format, value),
    } } as unknown as ClipboardEvent;
    select(view, 3, 4);
    expect(copyInline(event, view, false)).toBe(true);
    expect(data.get("text/plain")).toBe(String.raw`\*`);
    expect(workspace.source).toBe(String.raw`A \* B`);
    expect(copyInline(event, view, true)).toBe(true);
    expect(workspace.source).toBe("A  B");
    expect(undo(view)).toBe(true);
    expect(workspace.source).toBe(String.raw`A \* B`);
  }));

  for (const source of ["2*3*4 = 24", "use my_var_name here", "see _config_ file", "a *very* plain word"]) {
    it(`keeps typed Markdown-like characters in ${source}`, () => withWorkspace("", (workspace) => {
      for (const character of source) { type(workspace.view, character); }
      expect(workspace.source).toBe(source);
    }));
  }

  for (const [name, source, from, to, action, expected] of [
    ["Delete before bold closer", "a **bold** c", 8, 8, "Delete", "a **bold**c"],
    ["Backspace after bold closer", "a **bold** c", 10, 10, "Backspace", "a **bol** c"],
    ["delete selection across closer", "a **bold** c", 6, 11, "Backspace", "a **bo**c"],
    ["Delete at link end", "a [link](https://x.y) c", 7, 7, "Delete", "a [link](https://x.y)c"],
  ] as const) {
    it(name, () => withWorkspace(source, (workspace) => {
      select(workspace.view, from, to);
      key(workspace.view, action);
      expect(workspace.source).toBe(expected);
    }));
  }

  it("replaces a selection crossing a closer without dropping the paired marker", () => {
    withWorkspace("a **bold** c", (workspace) => {
      select(workspace.view, 6, 11);
      type(workspace.view, "X");
      expect(workspace.source).toBe("a **boX**c");
    });
  });

  for (const [name, source, position, navigation, expected] of [
    ["heading Left", "# Title", 2, cursorCharLeft, "# xTitle"],
    ["heading Home", "# Title", 2, cursorLineBoundaryBackward, "# xTitle"],
    ["list Left", "- item", 2, cursorCharLeft, "- xitem"],
    ["quote Left", "> quote", 2, cursorCharLeft, "> xquote"],
  ] as const) {
    it(`keeps the block marker intact after ${name}`, () => withWorkspace(source, (workspace) => {
      select(workspace.view, position);
      navigation(workspace.view);
      type(workspace.view, "x");
      expect(workspace.source).toBe(expected);
    }));
  }

  it("removes only the heading marker when Backspace starts its visible text", () => {
    withWorkspace("Para\n\n# Title", (workspace) => {
      select(workspace.view, 8);
      key(workspace.view, "Backspace");
      expect(workspace.source).toBe("Para\n\nTitle");
    });
  });

  for (const [name, source, from, to, expected] of [
    ["toggle one word inside bold", "**hello world**", 8, 13, "**hello** world"],
    ["bold across paragraphs", "one\n\ntwo", 0, 8, "**one**\n\n**two**"],
    ["keep trailing space outside bold", "word next", 0, 5, "**word** next"],
    ["overlap with existing bold", "**bold** text", 4, 11, "**bold te**xt"],
    ["toggle two complete bold words", "**a** **b**", 0, 11, "a b"],
  ] as const) {
    it(name, () => withWorkspace(source, (workspace) => {
      select(workspace.view, from, to);
      formatInline(workspace.view, "**");
      expect(workspace.source).toBe(expected);
    }));
  }

  it("adds italic inside bold without breaking either paired style", () => {
    withWorkspace("**bold word**", (workspace) => {
      select(workspace.view, 7, 11);
      formatInline(workspace.view, "*");
      expect(workspace.source).toBe("**bold *word***");
    });
  });

  it("merges new bold text before an adjacent bold run", () => {
    withWorkspace("a**bold**", (workspace) => {
      select(workspace.view, 0, 1);
      formatInline(workspace.view, "**");
      expect(workspace.source).toBe("**abold**");
    });
  });

  it("joins matching bold runs across a plain line break", () => {
    withWorkspace("a **bold**\n**b**", (workspace) => {
      select(workspace.view, workspace.view.state.doc.line(2).from);
      key(workspace.view, "Backspace");
      expect(workspace.source).toBe("a **boldb**");
    });
  });

  it("joins matching bold runs with Delete at the prior line end", () => {
    withWorkspace("a **bo**\n**l** b", (workspace) => {
      select(workspace.view, workspace.view.state.doc.line(1).to);
      key(workspace.view, "Delete");
      expect(workspace.source).toBe("a **bol** b");
    });
  });

  it("deletes a visible letter before adjacent nested and strong runs", () => {
    withWorkspace("> ***re*****mi**d", (workspace) => {
      select(workspace.view, 10);
      key(workspace.view, "Backspace");
      expect(workspace.source).toBe("> ***r*****mi**d");
    });
  });

  it("removes a one-letter combined run as one visible Backspace", () => {
    withWorkspace("a ***b***\n**old** **bx**", (workspace) => {
      select(workspace.view, 9);
      key(workspace.view, "Backspace");
      expect(workspace.source).toBe("a \n**old** **bx**");
    });
  });

  it("deletes visible text before a bold closer without leaving an orphan marker", () => {
    withWorkspace("x **bold** ", (workspace) => {
      select(workspace.view, 11);
      key(workspace.view, "Backspace");
      key(workspace.view, "Backspace");
      expect(workspace.source).toBe("x **bol**");
    });
  });

  it("preserves an escaped star and quote markers when joining quoted lines", () => {
    withWorkspace("> \\*x*\n> *y*", (workspace) => {
      const next = workspace.view.state.doc.line(2);
      select(workspace.view, next.from + 3);
      key(workspace.view, "Backspace");
      expect(workspace.source).toBe("> \\*x*\n> y");
    });
  });

  it("keeps an encoded URL when only the label changes", () => {
    withWorkspace("see [docs](https://x.y/a%20b?q=1) now", (workspace) => {
      select(workspace.view, 6);
      const target = linkTarget(workspace.view.state);
      applyLink(workspace.view, target, "documents", target.url);
      expect(workspace.source).toBe("see [documents](https://x.y/a%20b?q=1) now");
    });
  });

  for (const source of ["<https://example.com/old>", "<reader@example.com>", "https://example.com/old", "www.example.com"]) {
    it(`edits a recognized autolink without losing its source form: ${source}`, () => {
      withWorkspace(`See ${source} now`, (workspace) => {
        select(workspace.view, 5 + Math.floor(source.length / 2));
        const target = linkTarget(workspace.view.state);
        expect(target.autolink).toBe(source.startsWith("<") ? "angle" : "bare");
        expect(target.label).toBe(source.replace(/^<|>$/g, ""));
        applyLink(workspace.view, target, target.label, target.url);
        expect(workspace.source).toBe(`See ${source} now`);
        const changed = target.url.replace("old", "new").replace("reader", "writer").replace("example.com", "example.org");
        const updated = linkTarget(workspace.view.state);
        applyLink(workspace.view, updated, changed, changed);
        expect(workspace.source).toContain(source.startsWith("<") ? `<${changed}>` : changed);
        expect(undo(workspace.view)).toBe(true);
        expect(workspace.source).toBe(`See ${source} now`);
        expect(redo(workspace.view)).toBe(true);
      });
    });
  }

  it("converts an autolink to an inline link when its visible text differs from its URL", () => {
    withWorkspace("See <https://example.com> now", (workspace) => {
      select(workspace.view, 8);
      const target = linkTarget(workspace.view.state);
      applyLink(workspace.view, target, "Guide", "https://example.com");
      expect(workspace.source).toBe("See [Guide](https://example.com) now");
    });
  });

  it("keeps email and www destinations usable when an autolink becomes an inline link", () => {
    for (const [source, expected] of [
      ["<reader@example.com>", "[Mail](mailto:reader@example.com)"],
      ["www.example.com", "[Site](https://www.example.com)"],
    ] as const) {
      withWorkspace(source, (workspace) => {
        select(workspace.view, 3);
        applyLink(workspace.view, linkTarget(workspace.view.state), expected.startsWith("[Mail") ? "Mail" : "Site", source.replace(/^<|>$/g, ""));
        expect(workspace.source).toBe(expected);
      });
    }
  });

  for (const use of ["[Guide][docs]", "[docs][]", "[docs]"]) {
    it(`keeps reference source and definition intact through the inline-link command: ${use}`, () => {
      const source = `${use}\n\n[docs]: https://example.com/read`;
      withWorkspace(source, (workspace) => {
        select(workspace.view, 2);
        const target = linkTarget(workspace.view.state);
        expect(target.reference).toBe(true);
        expect(() => applyLink(workspace.view, target, "changed", "https://example.com/new")).toThrow("Edit reference links directly in Markdown source");
        expect(workspace.source).toBe(source);
        workspace.setMode(false);
        expect(workspace.source).toBe(source);
      });
    });
  }

  for (const [use, edited] of [
    ["[Guide][docs]", "[Manual][docs]"],
    ["[docs][]", "[Manual][docs]"],
    ["[docs]", "[Manual][docs]"],
  ] as const) {
    it(`edits one ${use} label and its shared destination in Markdown`, () => {
      const source = `${use} and [docs]\n\n[docs]: https://example.com/read`;
      withWorkspace(source, (workspace) => {
        workspace.setMode(false);
        select(workspace.view, 2);
        const target = linkTarget(workspace.view.state);
        expect(target.referenceUse).toBeDefined();
        expect(target.url).toBe("https://example.com/read");
        applyReferenceLink(workspace.view, target, "Manual", "https://example.com/new");
        expect(workspace.source).toBe(`${edited} and [docs]\n\n[docs]: https://example.com/new`);
      });
    });
  }

  it("accepts the whole reference use and keeps its form for a destination-only edit", () => {
    const source = "[Guide][docs] and [docs]\n\n[docs]: https://example.com/read";
    withWorkspace(source, (workspace) => {
      workspace.setMode(false);
      select(workspace.view, 0, "[Guide][docs]".length);
      const target = linkTarget(workspace.view.state);
      expect(target.referenceUse).toBeDefined();
      applyReferenceLink(workspace.view, target, "Guide", "https://example.com/new");
      expect(workspace.source).toBe("[Guide][docs] and [docs]\n\n[docs]: https://example.com/new");
      expect(undo(workspace.view)).toBe(true);
      expect(workspace.source).toBe(source);
      expect(redo(workspace.view)).toBe(true);
      expect(workspace.source).toBe("[Guide][docs] and [docs]\n\n[docs]: https://example.com/new");
    });
  });

  it("does not offer the inline-link form for a reference definition", () => {
    const source = "[Guide][docs]\n\n[docs]: https://example.com/read";
    withWorkspace(source, (workspace) => {
      for (const [from, to] of [
        [source.indexOf("[docs]:"), source.indexOf("[docs]:")],
        [source.indexOf("https://"), source.indexOf("https://") + "https://example.com/read".length],
      ] as const) {
        select(workspace.view, from, to);
        const target = linkTarget(workspace.view.state);
        expect(target.reference).toBe(true);
        expect(() => applyLink(workspace.view, target, "changed", "https://example.com/new")).toThrow("Edit reference links directly in Markdown source");
        expect(workspace.source).toBe(source);
      }
    });
  });

  it("does not toggle a checkbox while the file is busy", () => {
    withWorkspace("- [ ] task", (workspace) => {
      workspace.setFileBusy(true);
      const checkbox = workspace.view.contentDOM.querySelector<HTMLInputElement>("input.fm-task-checkbox");
      expect(checkbox).not.toBeNull();
      checkbox!.checked = true;
      checkbox!.dispatchEvent(new Event("change"));
      expect(workspace.source).toBe("- [ ] task");
      expect(checkbox!.checked).toBe(false);
    });
  });

  it("hides a file BOM from Visual but retains its exact source", () => {
    const source = "\ufeff# Title\n\ntext";
    withWorkspace(source, (workspace) => {
      expect(workspace.view.state.doc.toString()).toBe("# Title\n\ntext");
      expect(workspace.view.state.field(rawSource)).toBe(source);
      expect(workspace.view.state.field(visualFormatting).hidden.size).toBeGreaterThan(0);
    });
  });
});
