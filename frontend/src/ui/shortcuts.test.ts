// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { StateEffect } from "@codemirror/state";
import { Workspace } from "./workspace";

let root: HTMLDivElement;
let workspace: Workspace;

/** Send a real keydown through CodeMirror's installed keymap. */
function shortcut(key: string, shift = false): void {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const event = new KeyboardEvent("keydown", {
    key: shift ? key.toUpperCase() : key,
    code: /^\d$/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`,
    ctrlKey: !mac,
    metaKey: mac,
    shiftKey: shift,
    bubbles: true,
    cancelable: true,
  });
  // Real browsers expose the physical letter keyCode, which CodeMirror uses
  // to resolve Shift plus a letter across keyboard layouts.
  Object.defineProperty(event, "keyCode", { value: key.toUpperCase().charCodeAt(0) });
  workspace.view.contentDOM.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
}

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  workspace = new Workspace(root, {
    read: vi.fn(async () => new Uint8Array()),
    download: vi.fn(),
    confirmDiscard: vi.fn(() => true),
  });
});

afterEach(() => { workspace.destroy(); root.remove(); });

describe.each(["Visual", "Markdown"] as const)("%s formatting shortcuts", (mode) => {
  /** Switch modes after loading the same source, so both use the public editor state. */
  function open(source: string): void {
    workspace.replaceDocument("Shortcut.md", source);
    if (mode === "Markdown") { workspace.setMode(false); }
  }

  it.each([1, 2, 3, 4, 5, 6])("sets heading %i and returns to paragraph with Mod-0", (level) => {
    open("First\nSecond");
    workspace.view.dispatch({ selection: { anchor: 8 } });
    shortcut(String(level));
    expect(workspace.source).toBe(`First\n${"#".repeat(level)} Second`);
    shortcut("0");
    expect(workspace.source).toBe("First\nSecond");
  });

  it("toggles a selected quote as one undoable action", () => {
    open("First\nSecond\nThird");
    workspace.view.dispatch({ selection: { anchor: 0, head: 12 } });
    shortcut("b", true);
    expect(workspace.source).toBe("> First\n> Second\n\nThird");
    root.querySelector<HTMLButtonElement>('[data-action="undo"]')?.click();
    expect(workspace.source).toBe("First\nSecond\nThird");
  });

  it("converts a task through bullet and numbered lists without changing nearby lines", () => {
    open("- [x] Ship\nNeighbor");
    workspace.view.dispatch({ selection: { anchor: 6 } });
    shortcut("u", true);
    expect(workspace.source).toBe("- Ship\nNeighbor");
    shortcut("o", true);
    expect(workspace.source).toBe("1. Ship\nNeighbor");
    shortcut("t", true);
    expect(workspace.source).toBe("1. [ ] Ship\nNeighbor");
    root.querySelector<HTMLButtonElement>('[data-action="undo"]')?.click();
    expect(workspace.source).toBe("1. Ship\nNeighbor");
  });

  it("does not rewrite code or a locked document", () => {
    open("```go\nfirst()\n```\nAfter");
    workspace.view.dispatch({ selection: { anchor: 7 } });
    shortcut("2");
    shortcut("b", true);
    shortcut("u", true);
    shortcut("o", true);
    shortcut("t", true);
    expect(workspace.source).toBe("```go\nfirst()\n```\nAfter");
    workspace.view.dispatch({ selection: { anchor: workspace.source.indexOf("After") } });
    workspace.view.dispatch({ effects: StateEffect.appendConfig.of(EditorState.readOnly.of(true)) });
    shortcut("1");
    shortcut("t", true);
    shortcut("b");
    shortcut("i");
    expect(workspace.source).toBe("```go\nfirst()\n```\nAfter");
  });
});
