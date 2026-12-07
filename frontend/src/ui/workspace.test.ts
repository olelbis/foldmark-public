// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteCharBackward, deleteCharForward, isolateHistory, undo, redo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { EditorState, StateEffect } from "@codemirror/state";
import { Workspace, sampleDocument } from "./workspace";
import { inlineFormat, setHeading, toggleList } from "../editor/commands";
import { backspaceBeforeHorizontalRule } from "../editor/block-edit";
import type { WorkspacePorts } from "./browser";

let root: HTMLDivElement;
let workspace: Workspace;
let ports: WorkspacePorts;

/** Exercise controls through the public DOM rather than invoking private handlers. */
function click(action: string): void {
  const button = root.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
  if (!button) { throw new Error(`Missing ${action}`); }
  button.click();
}

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  ports = { read: vi.fn(async () => new TextEncoder().encode("# Imported\r\n\r\nCafé 🦊\n")), download: vi.fn(), confirmDiscard: vi.fn(() => true) };
  workspace = new Workspace(root, ports);
});
afterEach(() => { workspace.destroy(); root.remove(); });

describe("working document controls", () => {
  it("explains a refused partial cut while retaining clean source and a usable clipboard copy", () => {
    const source = "Before\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\nAfter";
    workspace.replaceDocument("Table.md", source);
    workspace.view.dispatch({ selection: { anchor: 2, head: source.indexOf("2 |") } });
    const selected = workspace.view.state.selection;
    const data = new Map<string, string>();
    const event = new Event("cut", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { clearData: () => data.clear(), setData: (type: string, value: string) => data.set(type, value) } });
    workspace.view.contentDOM.dispatchEvent(event);
    expect(data.get("text/plain")).toContain("| A | B |");
    expect(workspace.source).toBe(source);
    expect(workspace.view.state.selection.eq(selected)).toBe(true);
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(false);
    expect(undo(workspace.view)).toBe(false);
    click("dismiss-notice");
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(true);
    deleteCharBackward(workspace.view);
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(false);
  });

  it("permits ordinary deletion and the suggested Markdown removal without a table warning", () => {
    const source = "Before\n\n| A |\n| - |\n| 1 |\n\nAfter";
    workspace.replaceDocument("Table.md", source);
    workspace.view.dispatch({ selection: { anchor: 0, head: 6 } });
    deleteCharBackward(workspace.view);
    expect(workspace.source).toBe(source.slice(6));
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(true);
    undo(workspace.view);
    workspace.setMode(false);
    workspace.view.dispatch({ selection: { anchor: 0, head: workspace.view.state.doc.length } });
    deleteCharBackward(workspace.view);
    expect(workspace.source).toBe("");
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(true);
    undo(workspace.view);
    expect(workspace.source).toBe(source);
    workspace.setMode(true);
    workspace.view.dispatch({ selection: { anchor: 0, head: workspace.view.state.doc.length }, effects: StateEffect.appendConfig.of(EditorState.readOnly.of(true)) });
    deleteCharBackward(workspace.view);
    expect(workspace.source).toBe(source);
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(true);
  });

  it.each([deleteCharBackward, deleteCharForward])("explains a refused table selection deletion without changing source, selection or history: %s", (remove) => {
    const original = "\uFEFFBefore\r\n\r\n| A | B |\r\n| - | - |\r\n| 1 | 2 |\r\n\r\nAfter\r\n";
    workspace.replaceDocument("Table.md", original);
    workspace.view.dispatch({ changes: { from: 1, insert: "!" }, annotations: isolateHistory.of("full"), userEvent: "input.type" });
    const edited = workspace.source;
    workspace.view.dispatch({ selection: { anchor: 0, head: workspace.view.state.doc.length } });
    const selected = workspace.view.state.selection;
    workspace.view.focus();
    expect(remove(workspace.view)).toBe(true);
    expect(workspace.source).toBe(edited);
    expect(workspace.view.state.selection.eq(selected)).toBe(true);
    expect(workspace.dirty).toBe(true);
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(false);
    expect(root.querySelector("[data-notice-message]")?.textContent).toContain("Markdown mode");
    expect(workspace.view.hasFocus).toBe(true);
    expect(undo(workspace.view)).toBe(true);
    expect(workspace.source).toBe(original);
    expect(redo(workspace.view)).toBe(true);
    expect(workspace.source).toBe(edited);
  });

  it("copies only the active fenced block without editing Markdown or history", async () => {
    const source = "Before\n\n```go\nfmt.Println(\"🦊\")\n\nnext()\n```\n\n```python\nprint('two')\n```";
    workspace.replaceDocument("Code.md", source);
    const copy = vi.fn(async (_code: string) => {});
    workspace.configureCodeCopy(copy);
    const buttons = root.querySelectorAll<HTMLButtonElement>(".fm-copy-code");
    expect(buttons).toHaveLength(2);
    buttons[0]?.click();
    await vi.waitFor(() => expect(copy).toHaveBeenCalledWith('fmt.Println("🦊")\n\nnext()'));
    expect(workspace.source).toBe(source);
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("Code copied");
    buttons[1]?.click();
    await vi.waitFor(() => expect(copy).toHaveBeenLastCalledWith("print('two')"));
    root.querySelector<HTMLButtonElement>('[data-mode="source"]')?.click();
    expect(root.querySelectorAll(".fm-copy-code")).toHaveLength(0);
  });

  it("reports a failed code copy and disables an empty block", async () => {
    workspace.replaceDocument("Code.md", "```\n\n```");
    const copy = vi.fn(async (_code: string): Promise<void> => { throw new Error("Pasteboard unavailable"); });
    workspace.configureCodeCopy(copy);
    expect(root.querySelector<HTMLButtonElement>(".fm-copy-code")?.disabled).toBe(true);
    workspace.replaceDocument("Code.md", "```\nhello\n```");
    root.querySelector<HTMLButtonElement>(".fm-copy-code")?.click();
    await vi.waitFor(() => expect(root.querySelector(".notice")?.textContent).toContain("Pasteboard unavailable"));
    expect(workspace.source).toBe("```\nhello\n```");
  });
  it("rejects an edit that cannot be saved or recovered under the 2 MiB limit", () => {
    workspace.replaceDocument("Budget.md", "Start");
    workspace.view.dispatch({ changes: { from: 5, insert: "a".repeat(2 * 1024 * 1024) } });
    expect(workspace.source.length).toBe(5);
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("2 MiB");
    workspace.view.dispatch({ changes: { from: 5, insert: " safe" } });
    expect(workspace.source).toBe("Start safe");
  });
  it("opens Insert by keyboard, navigates enabled items, and closes without editing", () => {
    workspace.replaceDocument("Menu.md", "- item\n");
    workspace.view.dispatch({ selection: { anchor: 3 } });
    const trigger = root.querySelector<HTMLButtonElement>('[data-action="insert-menu"]')!;
    const menu = root.querySelector<HTMLElement>("#insert-menu")!;
    const original = workspace.source;
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(menu.hidden).toBe(false);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(menu.querySelector('[data-action="outdent"]'));
    menu.querySelector('[data-action="outdent"]')?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(document.activeElement).toBe(menu.querySelector('[data-action="indent"]'));
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(document.activeElement).toBe(menu.querySelector('[data-action="code-block"]'));
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(document.activeElement).toBe(menu.querySelector('[data-action="horizontal-rule"]'));
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(document.activeElement).toBe(menu.querySelector('[data-action="code-block"]'));
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(menu.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
    expect(workspace.source).toBe(original);
    click("insert-menu");
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(menu.hidden).toBe(true);
    expect(document.activeElement).toBe(root.querySelector('[data-action="find"]'));
  });

  it("runs a menu command at the preserved caret and keeps one-step undo", () => {
    workspace.replaceDocument("Menu.md", "Before\n\nAfter");
    workspace.view.dispatch({ selection: { anchor: 3 } });
    click("insert-menu");
    click("horizontal-rule");
    expect(root.querySelector<HTMLElement>("#insert-menu")?.hidden).toBe(true);
    expect(workspace.source).toBe("Before\n\n---\n\nAfter");
    click("undo");
    expect(workspace.source).toBe("Before\n\nAfter");
  });

  it("inserts a hard line break from the visible control only in Visual", () => {
    workspace.replaceDocument("Breaks.md", "First\nSecond");
    workspace.view.dispatch({ selection: { anchor: 5 } });
    click("hard-break");
    expect(workspace.source).toBe("First  \n\nSecond");
    click("undo");
    expect(workspace.source).toBe("First\nSecond");
    root.querySelector<HTMLButtonElement>('[data-mode="source"]')?.click();
    expect(root.querySelector<HTMLButtonElement>('[data-action="hard-break"]')?.disabled).toBe(true);
  });
  it("inserts a standalone thematic break from a paragraph and preserves undo, BOM and CRLF", () => {
    const original = "\uFEFFBefore **bold**\r\n\r\nAfter\r\n";
    workspace.replaceDocument("Rule.md", original);
    workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.toString().indexOf("bold") } });
    click("horizontal-rule");
    expect(workspace.source).toBe("\uFEFFBefore **bold**\r\n\r\n---\r\n\r\nAfter\r\n");
    expect(root.querySelector('[role="separator"][aria-label="Horizontal rule"]')).not.toBeNull();
    click("undo");
    expect(workspace.source).toBe(original);
    click("redo");
    expect(workspace.source).toContain("\r\n---\r\n");
  });

  it("places a thematic break after a whole list, quote, table or code block without altering their content", () => {
    for (const source of ["- first\n- second\n\nAfter", "> first\n> second\n\nAfter", "| A |\n| - |\n| first |\n\nAfter", "```go\nfirst()\n```\n\nAfter"]) {
      workspace.replaceDocument("Rule.md", source);
      workspace.view.dispatch({ selection: { anchor: source.indexOf("first") } });
      click("horizontal-rule");
      expect(workspace.source).toBe(source.replace("\n\nAfter", "\n\n---\n\nAfter"));
      click("undo");
      expect(workspace.source).toBe(source);
    }
  });

  it("uses an existing blank line for a thematic break without turning the preceding text into a heading", () => {
    workspace.replaceDocument("Rule.md", "Before\n\nAfter");
    workspace.view.dispatch({ selection: { anchor: "Before\n".length } });
    click("horizontal-rule");
    expect(workspace.source).toBe("Before\n\n---\n\nAfter");
  });

  it("removes a visual thematic break as one unit from the next paragraph", () => {
    workspace.replaceDocument("Rule.md", "Before\n\n---\n\nAfter");
    workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.toString().indexOf("After") } });
    expect(backspaceBeforeHorizontalRule(workspace.view)).toBe(true);
    expect(workspace.source).toBe("Before\n\nAfter");
  });
  it("finds Unicode text in both modes and wraps next/previous results", () => {
    workspace.replaceDocument("Find.md", "Café and café.\nИдея and идея.");
    click("find");
    const query = root.querySelector<HTMLInputElement>("[data-search-query]");
    if (!query) { throw new Error("Missing search query"); }
    query.value = "CAFÉ";
    query.dispatchEvent(new Event("input"));
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("1 of 2");
    expect(workspace.view.state.doc.sliceString(workspace.view.state.selection.main.from, workspace.view.state.selection.main.to)).toBe("Café");
    click("search-next");
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("2 of 2");
    click("search-next");
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("1 of 2");
    click("search-prev");
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("2 of 2");
    const matchCase = root.querySelector<HTMLInputElement>("[data-search-case]");
    if (!matchCase) { throw new Error("Missing case option"); }
    matchCase.checked = true;
    matchCase.dispatchEvent(new Event("change"));
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("No matches");
    click("search-close");
    expect(root.querySelector<HTMLElement>(".search-panel")?.hidden).toBe(true);
  });

  it("replaces one or all source matches as undoable edits without changing BOM or CRLF", () => {
    const original = "\uFEFF# Note\r\n\r\n**bold** and bold\r\n";
    workspace.replaceDocument("Find.md", original);
    click("find");
    const query = root.querySelector<HTMLInputElement>("[data-search-query]");
    const replacement = root.querySelector<HTMLInputElement>("[data-search-replacement]");
    if (!query || !replacement) { throw new Error("Missing search inputs"); }
    query.value = "bold";
    query.dispatchEvent(new Event("input"));
    replacement.value = "clear";
    click("search-replace");
    expect(workspace.source).toBe("\uFEFF# Note\r\n\r\n**clear** and bold\r\n");
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("Replaced 1 · 1 of 1");
    click("undo");
    expect(workspace.source).toBe(original);
    click("search-replace-all");
    expect(workspace.source).toBe("\uFEFF# Note\r\n\r\n**clear** and clear\r\n");
    click("undo");
    expect(workspace.source).toBe(original);
    click("redo");
    expect(workspace.source).toBe("\uFEFF# Note\r\n\r\n**clear** and clear\r\n");
  });

  it("keeps Visual while finding and replacing a table cell", () => {
    workspace.replaceDocument("Table.md", "| Name |\n| --- |\n| Value |\n");
    click("find");
    const query = root.querySelector<HTMLInputElement>("[data-search-query]");
    const replacement = root.querySelector<HTMLInputElement>("[data-search-replacement]");
    if (!query || !replacement) { throw new Error("Missing search inputs"); }
    query.value = "Value";
    query.dispatchEvent(new Event("input"));
    expect(root.querySelector<HTMLButtonElement>('[data-mode="visual"]')?.getAttribute("aria-pressed")).toBe("true");
    replacement.value = "Result";
    click("search-replace");
    expect(root.querySelector<HTMLButtonElement>('[data-mode="visual"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(workspace.source).toContain("| Result |");
    click("undo");
    expect(workspace.source).toContain("| Value |");
  });

  it("updates results after an edit and supports keyboard navigation, replacement and Escape", () => {
    workspace.replaceDocument("Find.md", "one two one");
    click("find");
    const query = root.querySelector<HTMLInputElement>("[data-search-query]");
    const replacement = root.querySelector<HTMLInputElement>("[data-search-replacement]");
    if (!query || !replacement) { throw new Error("Missing search inputs"); }
    query.value = "one";
    query.dispatchEvent(new Event("input"));
    query.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("2 of 2");
    query.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", shiftKey: true, bubbles: true, cancelable: true }));
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("1 of 2");
    replacement.value = "three";
    replacement.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(workspace.source).toBe("three two one");
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("Replaced 1 · 1 of 1");
    workspace.view.dispatch({ changes: { from: workspace.view.state.doc.length, insert: " one" }, userEvent: "input.type" });
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("1 of 2");
    query.value = "absent";
    query.dispatchEvent(new Event("input"));
    expect(root.querySelector("[data-search-status]")?.textContent).toBe("No matches");
    expect(root.querySelector<HTMLButtonElement>('[data-action="search-replace-all"]')?.disabled).toBe(true);
    query.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(root.querySelector<HTMLElement>(".search-panel")?.hidden).toBe(true);
  });

  it("closes search while native file commands lock editing", () => {
    click("find");
    workspace.setFileBusy(true);
    expect(root.querySelector<HTMLElement>(".search-panel")?.hidden).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[data-action="find"]')?.disabled).toBe(true);
    workspace.setFileBusy(false);
    click("find");
    expect(root.querySelector<HTMLElement>(".search-panel")?.hidden).toBe(false);
  });

  it("quotes selected lines as one undoable edit and reports quote context", () => {
    workspace.replaceDocument("Quote.md", "first\nsecond\nthird");
    workspace.view.dispatch({ selection: { anchor: 1, head: 12 } });
    click("quote");
    expect(workspace.source).toBe("> first\n> second\n\nthird");
    expect(root.querySelector<HTMLButtonElement>('[data-action="quote"]')?.getAttribute("aria-pressed")).toBe("true");
    click("undo");
    expect(workspace.source).toBe("first\nsecond\nthird");
    click("redo");
    expect(workspace.source).toBe("> first\n> second\n\nthird");
    click("quote");
    expect(workspace.source).toBe("first\nsecond\n\nthird");
  });

  it("creates and checks a task in Visual, then preserves its Markdown and undo history", () => {
    workspace.replaceDocument("Tasks.md", "Write the draft");
    click("task");
    expect(workspace.source).toBe("- [ ] Write the draft");
    expect(root.querySelector<HTMLButtonElement>('[data-action="task"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(root.querySelector('[data-format-label]')?.textContent).toBe("Paragraph · Task list");
    const checkbox = root.querySelector<HTMLInputElement>(".fm-task-checkbox");
    expect(checkbox?.checked).toBe(false);
    expect(root.querySelector(".cm-content")?.textContent).not.toContain("[ ]");
    checkbox?.click();
    expect(workspace.source).toBe("- [x] Write the draft");
    click("undo");
    expect(workspace.source).toBe("- [ ] Write the draft");
    click("redo");
    expect(workspace.source).toBe("- [x] Write the draft");
    root.querySelector<HTMLButtonElement>('[data-mode="source"]')?.click();
    expect(root.querySelector(".cm-content")?.textContent).toContain("- [x] Write the draft");
    click("task");
    expect(workspace.source).toBe("- Write the draft");
  });

  it("edits selected nested tasks in one step while preserving adjacent lines and newline bytes", () => {
    workspace.replaceDocument("Tasks.md", "- parent\r\n  - child\n3. step\r\nNeighbor");
    workspace.view.dispatch({ selection: { anchor: 0, head: workspace.view.state.doc.toString().indexOf("Neighbor") } });
    click("task");
    expect(workspace.source).toBe("- [ ] parent\r\n  - [ ] child\n3. [ ] step\r\nNeighbor");
    click("undo");
    expect(workspace.source).toBe("- parent\r\n  - child\n3. step\r\nNeighbor");
    click("redo");
    expect(workspace.source).toBe("- [ ] parent\r\n  - [ ] child\n3. [ ] step\r\nNeighbor");
    click("task");
    expect(workspace.source).toBe("- parent\r\n  - child\n3. step\r\nNeighbor");
  });

  it("starts a task on an empty document and keeps its marker editable in source mode", () => {
    workspace.replaceDocument("Tasks.md", "");
    click("task");
    expect(workspace.source).toBe("- [ ] ");
    root.querySelector<HTMLButtonElement>('[data-mode="source"]')?.click();
    expect(root.querySelector(".cm-content")?.textContent).toBe("- [ ] ");
    click("undo");
    expect(workspace.source).toBe("");
  });

  it("converts a task to the requested list type, then removes that list on a second click", () => {
    workspace.replaceDocument("Tasks.md", "- [x] Ship");
    click("ordered");
    expect(workspace.source).toBe("1. Ship");
    click("ordered");
    expect(workspace.source).toBe("Ship");
    click("undo");
    expect(workspace.source).toBe("1. Ship");
  });

  it("nests one task with its child and restores exact source through undo", () => {
    workspace.replaceDocument("Lists.md", "- Parent\r\n- [ ] Task\n  - Child\r\n- Neighbor");
    workspace.view.dispatch({ selection: { anchor: workspace.source.indexOf("Task") } });
    click("indent");
    expect(workspace.source).toBe("- Parent\r\n  - [ ] Task\n    - Child\r\n- Neighbor");
    click("undo");
    expect(workspace.source).toBe("- Parent\r\n- [ ] Task\n  - Child\r\n- Neighbor");
    click("redo");
    expect(workspace.source).toBe("- Parent\r\n  - [ ] Task\n    - Child\r\n- Neighbor");
    click("outdent");
    expect(workspace.source).toBe("- Parent\r\n- [ ] Task\n  - Child\r\n- Neighbor");
  });

  it("keeps prose and a first list item unchanged when there is no parent", () => {
    workspace.replaceDocument("Lists.md", "- First\nPlain text");
    click("indent");
    expect(workspace.source).toBe("- First\nPlain text");
    workspace.view.dispatch({ selection: { anchor: workspace.source.indexOf("Plain") } });
    click("indent");
    click("outdent");
    expect(workspace.source).toBe("- First\nPlain text");
  });

  it("uses the full numbered parent marker width for indentation", () => {
    workspace.replaceDocument("Lists.md", "10. Parent\n11. Child");
    workspace.view.dispatch({ selection: { anchor: workspace.source.indexOf("Child") } });
    click("indent");
    expect(workspace.source).toBe("10. Parent\n    11. Child");
    click("outdent");
    expect(workspace.source).toBe("10. Parent\n11. Child");
  });

  it("quotes only unquoted lines and preserves mixed newline bytes", () => {
    workspace.replaceDocument("Mixed.md", "first\r\n> second\nthird");
    workspace.view.dispatch({ selection: { anchor: 1, head: 14 } });
    click("quote");
    expect(workspace.source).toBe("> first\r\n> second\n\r\nthird");
    click("quote");
    expect(workspace.source).toBe("first\r\nsecond\n\r\nthird");
  });

  it("isolates a single toggled quote from an adjacent line", () => {
    workspace.replaceDocument("Quote.md", "Keep\nFormat");
    workspace.view.dispatch({ selection: { anchor: 2 } });
    click("quote");
    expect(workspace.source).toBe("> Keep\n\nFormat");
    click("undo");
    expect(workspace.source).toBe("Keep\nFormat");
    workspace.replaceDocument("Quote.md", "> Keep\n> Format");
    workspace.view.dispatch({ selection: { anchor: workspace.source.length - 2 } });
    click("quote");
    expect(workspace.source).toBe("> Keep\n\nFormat");
    expect(root.querySelectorAll(".fm-quote")).toHaveLength(1);
    click("undo");
    expect(workspace.source).toBe("> Keep\n> Format");
    click("quote");
    expect(workspace.source).toBe("> Keep\n\nFormat");
  });

  it("removes a lazy quote continuation in one click after its separator is deleted", () => {
    workspace.replaceDocument("Quote.md", "> Keep\nFormat");
    workspace.view.dispatch({ selection: { anchor: workspace.source.length - 2 } });
    expect(root.querySelector<HTMLButtonElement>('[data-action="quote"]')?.getAttribute("aria-pressed")).toBe("true");
    click("quote");
    expect(workspace.source).toBe("> Keep\n\nFormat");
    expect(root.querySelectorAll(".fm-quote")).toHaveLength(1);
  });

  it("inserts and edits a link, revealing its Markdown only while active", () => {
    workspace.replaceDocument("Link.md", "Read this guide.");
    workspace.view.dispatch({ selection: { anchor: 10, head: 15 } });
    click("link");
    const form = root.querySelector<HTMLFormElement>(".link-popover")!;
    expect(form.hidden).toBe(false);
    expect(root.querySelector<HTMLInputElement>("[data-link-label]")?.value).toBe("guide");
    root.querySelector<HTMLInputElement>("[data-link-url]")!.value = "https://example.com/guide";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(workspace.source).toBe("Read this [guide](https://example.com/guide).");
    expect(root.querySelector(".cm-content")?.textContent).toBe("Read this [guide](https://example.com/guide).");
    expect(root.querySelector(".fm-link")?.textContent).toContain("guide");
    expect(form.hidden).toBe(true);
    click("undo");
    expect(workspace.source).toBe("Read this guide.");
    click("redo");
    expect(workspace.source).toBe("Read this [guide](https://example.com/guide).");
    workspace.view.dispatch({ selection: { anchor: workspace.source.indexOf("guide") + 1 } });
    click("link");
    expect(root.querySelector<HTMLInputElement>("[data-link-url]")?.value).toBe("https://example.com/guide");
    root.querySelector<HTMLInputElement>("[data-link-url]")!.value = "https://example.com/new";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(workspace.source).toBe("Read this [guide](https://example.com/new).");
  });

  it("rejects an active link and cancels without changing the document", () => {
    workspace.replaceDocument("Link.md", "safe text");
    workspace.view.dispatch({ selection: { anchor: 0, head: 4 } });
    click("link");
    const form = root.querySelector<HTMLFormElement>(".link-popover")!;
    root.querySelector<HTMLInputElement>("[data-link-url]")!.value = "javascript:alert(1)";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(workspace.source).toBe("safe text");
    expect(form.hidden).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("Only http");
    click("link-cancel");
    expect(form.hidden).toBe(true);
    expect(workspace.source).toBe("safe text");
  });

  it("closes the link form on Escape and validates malformed destinations", () => {
    workspace.replaceDocument("Link.md", "example");
    workspace.view.dispatch({ selection: { anchor: 0, head: 7 } });
    click("link");
    const form = root.querySelector<HTMLFormElement>(".link-popover")!;
    form.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(form.hidden).toBe(true);
    expect(workspace.source).toBe("example");
    click("link");
    root.querySelector<HTMLInputElement>("[data-link-url]")!.value = "https://";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(root.querySelector(".notice")?.textContent).toBe("Enter a valid web address");
    expect(workspace.source).toBe("example");
  });

  it("creates and edits a fenced block through its accessible language form", () => {
    workspace.replaceDocument("Code.md", "**Before**\n\nprint('hello')\n\n*After*");
    workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.toString().indexOf("print") } });
    click("code-block");
    const form = root.querySelector<HTMLFormElement>(".code-popover")!;
    const language = root.querySelector<HTMLInputElement>("[data-code-language]")!;
    expect(form.hidden).toBe(false);
    language.value = "python";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(workspace.source).toBe("**Before**\n\n```python\nprint('hello')\n```\n\n*After*");
    expect(form.hidden).toBe(true);
    expect(root.querySelector(".fm-code-language")?.textContent).toBe("python");
    expect(root.querySelector<HTMLButtonElement>('[data-action="bold"]')?.disabled).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[data-action="link"]')?.disabled).toBe(true);
    expect(root.querySelector<HTMLSelectElement>("select")?.disabled).toBe(true);
    click("code-block");
    expect(language.value).toBe("python");
    language.value = "go";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(workspace.source).toContain("```go\nprint('hello')\n```");
    click("undo");
    expect(workspace.source).toContain("```python");
    click("undo");
    expect(workspace.source).toBe("**Before**\n\nprint('hello')\n\n*After*");
  });

  it("formats the word at a caret and never inserts placeholder text", () => {
    workspace.replaceDocument("Words.md", "hello world");
    workspace.view.dispatch({ selection: { anchor: 5 } });
    click("bold");
    expect(workspace.source).toBe("**hello** world");
    click("undo");
    workspace.view.dispatch({ selection: { anchor: 6 } });
    click("italic");
    expect(workspace.source).toBe("hello *world*");
    workspace.replaceDocument("Empty.md", "   ");
    click("bold");
    expect(workspace.source).toBe("   ");
  });

  it("rejects invalid code labels and closes stale or cancelled forms safely", () => {
    workspace.replaceDocument("Code.md", "literal");
    click("code-block");
    const form = root.querySelector<HTMLFormElement>(".code-popover")!;
    const language = root.querySelector<HTMLInputElement>("[data-code-language]")!;
    language.value = "bad name";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(workspace.source).toBe("literal");
    expect(root.querySelector(".notice")?.textContent).toContain("without spaces");
    form.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(form.hidden).toBe(true);
    click("code-block");
    click("code-cancel");
    expect(form.hidden).toBe(true);
    click("code-block");
    workspace.view.dispatch({ changes: { from: 0, insert: "changed " } });
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(form.hidden).toBe(true);
    expect(workspace.source).toBe("changed literal");
    expect(root.querySelector(".notice")?.textContent).toContain("document changed");
  });

  it("confirms formatted code paste without changing source on cancel", () => {
    workspace.replaceDocument("Code.md", "```go\nvalue\n```");
    workspace.view.dispatch({ selection: { anchor: workspace.source.indexOf("value") + 5 } });
    const paste = () => {
      const event = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", { value: { getData: (type: string) => type === "text/plain" ? "**bold**" : "" } });
      workspace.view.contentDOM.dispatchEvent(event);
    };
    paste();
    const dialog = root.querySelector<HTMLElement>(".paste-popover")!;
    expect(dialog.hidden).toBe(false);
    expect(workspace.source).toBe("```go\nvalue\n```");
    click("paste-code-cancel");
    expect(dialog.hidden).toBe(true);
    expect(workspace.source).toBe("```go\nvalue\n```");
    paste();
    click("paste-code-confirm");
    expect(dialog.hidden).toBe(true);
    expect(workspace.source).toBe("```go\nvalue**bold**\n```");
    click("undo");
    expect(workspace.source).toBe("```go\nvalue\n```");
  });

  it("closes paste confirmation on Escape or source change and dismisses notices", () => {
    workspace.replaceDocument("Code.md", "```go\nvalue\n```");
    workspace.view.dispatch({ selection: { anchor: workspace.source.indexOf("value") + 5 } });
    const paste = () => {
      const event = new Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", { value: { getData: (type: string) => type === "text/plain" ? "**bold**" : "" } });
      workspace.view.contentDOM.dispatchEvent(event);
    };
    paste();
    const dialog = root.querySelector<HTMLElement>(".paste-popover")!;
    dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(dialog.hidden).toBe(true);
    paste();
    workspace.view.dispatch({ changes: { from: 0, insert: "intro\n" } });
    expect(dialog.hidden).toBe(true);
    expect(workspace.source).toBe("intro\n```go\nvalue\n```");
    workspace.showNotice("A warning");
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(false);
    click("dismiss-notice");
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(true);
    expect(workspace.source).toBe("intro\n```go\nvalue\n```");
  });

  it("offers one-click document navigation only when the writing pane overflows", () => {
    workspace.replaceDocument("Navigation.md", "First\n**Middle**\nLast");
    const pane = root.querySelector<HTMLElement>(".main-panel")!;
    const controls = root.querySelector<HTMLElement>(".document-jump")!;
    const top = root.querySelector<HTMLButtonElement>('[data-action="jump-top"]')!;
    const end = root.querySelector<HTMLButtonElement>('[data-action="jump-end"]')!;
    let contentHeight = 1200;
    Object.defineProperty(pane, "scrollHeight", { configurable: true, get: () => contentHeight });
    Object.defineProperty(pane, "clientHeight", { configurable: true, get: () => 400 });
    window.dispatchEvent(new Event("resize"));
    expect(controls.hidden).toBe(false);
    expect(top.disabled).toBe(true);
    expect(end.disabled).toBe(false);
    workspace.setFileBusy(true);
    expect(end.disabled).toBe(true);
    workspace.setFileBusy(false);
    expect(end.disabled).toBe(false);

    workspace.view.dispatch({ selection: { anchor: 2, head: 10 } });
    click("jump-end");
    expect(pane.scrollTop).toBe(1200);
    expect(workspace.view.state.selection.main.empty).toBe(true);
    expect(workspace.view.state.selection.main.head).toBe(workspace.view.state.doc.length);
    expect(top.disabled).toBe(false);
    expect(end.disabled).toBe(true);
    workspace.view.dispatch({ selection: { anchor: 2, head: 10 } });
    click("jump-top");
    expect(pane.scrollTop).toBe(0);
    expect(workspace.view.state.selection.main.empty).toBe(true);
    expect(workspace.view.state.selection.main.head).toBe(0);
    expect(workspace.source).toBe("First\n**Middle**\nLast");
    expect(top.disabled).toBe(true);

    contentHeight = 500;
    window.dispatchEvent(new Event("resize"));
    expect(controls.hidden).toBe(true);
    expect(top.disabled).toBe(true);
    expect(end.disabled).toBe(true);
    contentHeight = 521;
    window.dispatchEvent(new Event("resize"));
    expect(controls.hidden).toBe(false);
  });

  it("formats, switches modes, and preserves undo/redo and selection", () => {
    workspace.view.dispatch({ selection: { anchor: 2, head: 3 } });
    click("bold");
    expect(workspace.source).toContain("# **A** quiet");
    expect(root.querySelector(".cm-content")?.textContent).toContain("**A**");
    expect(root.querySelector(".fm-strong")?.textContent).toContain("A");
    expect(workspace.dirty).toBe(true);
    const selected = workspace.view.state.selection.main;
    root.querySelector<HTMLButtonElement>('[data-mode="source"]')?.click();
    expect(workspace.view.state.selection.main).toEqual(selected);
    expect(root.querySelector('[data-mode-label]')?.textContent).toBe("Markdown source");
    click("undo");
    expect(workspace.source).toBe(sampleDocument);
    click("redo");
    expect(workspace.source).toContain("**A**");
    workspace.setMode(true);
    expect(root.querySelector('[data-mode="visual"]')?.getAttribute("aria-pressed")).toBe("true");
  });

  it("routes native visual typing around hidden emphasis boundaries and keeps undo atomic", () => {
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: "***word***" }, selection: { anchor: 3 }, annotations: isolateHistory.of("full") });
    const handlers = workspace.view.state.facet(EditorView.inputHandler);
    const fallback = () => workspace.view.state.update({ changes: { from: 3, insert: " " } });
    expect(handlers.some(handler => handler(workspace.view, 3, 3, " ", fallback))).toBe(true);
    expect(workspace.source).toBe(" ***word***");
    expect(root.querySelector(".cm-content")?.textContent).toBe(" ***word***");
    expect(handlers.some(handler => handler(workspace.view, 5, 5, "x", fallback))).toBe(false);
    click("undo");
    expect(workspace.source).toBe("***word***");
    click("redo");
    expect(workspace.source).toBe(" ***word***");
    workspace.view.dispatch({ selection: { anchor: 4, head: 8 } });
    const noClipboard = new Event("copy", { bubbles: true });
    root.querySelector(".cm-content")?.dispatchEvent(noClipboard);
  });

  it("Enter at a hidden opening boundary moves the break outside the paired format", () => {
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: "Una *parola*, e altro." }, selection: { anchor: 5 } });
    workspace.view.focus();
    root.querySelector(".cm-content")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true, cancelable: true }));
    expect(workspace.source).toBe("Una \n*parola*, e altro.");
    expect(root.querySelector(".cm-content")?.textContent).toContain("*parola*");
    expect(root.querySelector(".fm-emphasis")?.textContent).toContain("parola");
  });

  it("returns focus and the same cursor after switching modes at either hidden edge", () => {
    for (const marker of ["*", "**", "***"]) {
      const text = `${marker}word${marker}`;
      workspace.setMode(false);
      workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: text } });
      for (const position of [marker.length, marker.length + 4]) {
        workspace.view.dispatch({ selection: { anchor: position } });
        const button = root.querySelector<HTMLButtonElement>('[data-mode="visual"]')!;
        button.focus();
        expect(document.activeElement).toBe(button);
        button.click();
        expect(document.activeElement).toBe(workspace.view.contentDOM);
        expect(workspace.view.state.selection.main.head).toBe(position);
        expect(workspace.source).toBe(text);
        root.querySelector<HTMLButtonElement>('[data-mode="source"]')!.click();
        expect(document.activeElement).toBe(workspace.view.contentDOM);
        expect(workspace.view.state.selection.main.head).toBe(position);
      }
    }
  });

  it("places DOM-ambiguous whitespace at the actual cursor after italic", () => {
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: "*word*" }, selection: { anchor: 5 } });
    const handlers = workspace.view.state.facet(EditorView.inputHandler);
    const fallback = () => workspace.view.state.update({ changes: { from: 1, insert: " " } });
    expect(handlers.some(handler => handler(workspace.view, 1, 1, " ", fallback))).toBe(true);
    expect(workspace.source).toBe("*word* ");
    expect(root.querySelector(".fm-emphasis")?.textContent).toBe("word");
  });

  it("keeps each toolbar action as a distinct undo step regardless of timing", () => {
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: "hello" }, selection: { anchor: 0, head: 5 } });
    click("bold");
    click("italic");
    expect(workspace.source).toBe("***hello***");
    click("undo");
    expect(workspace.source).toBe("**hello**");
    click("undo");
    expect(workspace.source).toBe("hello");
    click("redo");
    expect(workspace.source).toBe("**hello**");
    click("redo");
    expect(workspace.source).toBe("***hello***");
  });

  it("copies/cuts complete visible formats and pastes without orphan or duplicate markers", () => {
    const source = "Before ***word*** after";
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: source }, selection: { anchor: 10, head: 14 } });
    const content = root.querySelector(".cm-content")!;
    const data = new Map<string, string>();
    const transfer = { clearData: () => data.clear(), setData: (type: string, text: string) => data.set(type, text), getData: (type: string) => data.get(type) ?? "" };
    const clipboard = (type: string) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", { value: transfer });
      content.dispatchEvent(event);
    };
    clipboard("copy");
    expect(data.get("text/plain")).toBe("***word***");
    expect(workspace.source).toBe(source);
    clipboard("paste");
    expect(workspace.source).toBe(source);
    workspace.view.dispatch({ selection: { anchor: 10, head: 14 } });
    clipboard("cut");
    expect(workspace.source).toBe("Before  after");
    expect(content.textContent).not.toContain("*");
    clipboard("paste");
    expect(workspace.source).toBe(source);
    workspace.view.dispatch({ selection: { anchor: 10, head: 14 } });
    data.clear();
    data.set("text/plain", " 新しい ");
    clipboard("paste");
    expect(workspace.source).toBe("Before  ***新しい***  after");
    expect(content.textContent).not.toContain("*");
    // Clipboard input bypasses the whitespace rewrite when it is ordinary text.
    workspace.view.dispatch({ selection: { anchor: 0 } });
    data.set("text/plain", "plain");
    clipboard("paste");
    expect(workspace.source).toContain("plainBefore");
    // A read-only editor must not cut or paste into the buffer.
    workspace.view.dispatch({ effects: StateEffect.appendConfig.of(EditorState.readOnly.of(true)) });
    const original = workspace.source;
    clipboard("cut");
    clipboard("paste");
    expect(workspace.source).toBe(original);
  });

  it("reflects cursor and selection formatting in controls without editing the document", async () => {
    const source = "## A **bold** and *italic* paragraph\n\n- item";
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: source }, selection: { anchor: 9 } });
    const readButton = (action: string) => root.querySelector(`[data-action="${action}"]`)?.getAttribute("aria-pressed");
    expect(readButton("bold")).toBe("true");
    expect(readButton("italic")).toBe("false");
    expect(root.querySelector<HTMLSelectElement>("select")?.value).toBe("2");
    expect(root.querySelector("[data-format-label]")?.textContent).toBe("Heading 2 · Bold");
    workspace.view.dispatch({ selection: { anchor: source.indexOf("italic") + 1 } });
    expect(readButton("bold")).toBe("false");
    expect(readButton("italic")).toBe("true");
    workspace.setMode(false);
    expect(readButton("italic")).toBe("true");
    workspace.setMode(true);
    workspace.view.dispatch({ selection: { anchor: source.indexOf("bold"), head: source.indexOf("paragraph") } });
    expect(readButton("bold")).toBe("false");
    expect(readButton("italic")).toBe("false");
    workspace.view.dispatch({ selection: { anchor: source.indexOf("item") + 1 } });
    expect(readButton("bullet")).toBe("true");
    expect(root.querySelector<HTMLSelectElement>("select")?.value).toBe("0");
    expect(workspace.source).toBe(source);
    click("undo");
    expect(workspace.source).toBe(sampleDocument);
    await workspace.open(new File([""], "Imported.md"));
    expect(root.querySelector<HTMLSelectElement>("select")?.value).toBe("1");
    expect(root.querySelector("[data-format-label]")?.textContent).toBe("Heading 1");
  });

  it("native drag captures complete formatted source and restores cancelled selections", () => {
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: "Before **word** after" }, selection: { anchor: 9, head: 13 } });
    const original = workspace.view.state.selection;
    const transfer = { setData: vi.fn(), effectAllowed: "" };
    const content = root.querySelector(".cm-content")!;
    const start = new Event("dragstart", { bubbles: true, cancelable: true });
    Object.defineProperty(start, "dataTransfer", { value: transfer });
    content.dispatchEvent(start);
    expect(transfer.setData).toHaveBeenCalledWith("Text", "**word**");
    expect(workspace.view.state.selection.main.from).toBe(7);
    expect(workspace.view.state.selection.main.to).toBe(15);
    expect(workspace.source).toBe("Before **word** after");
    content.dispatchEvent(new Event("dragend", { bubbles: true }));
    expect(workspace.view.state.selection).toEqual(original);
    // After an actual move, dragend must not restore stale positions.
    content.dispatchEvent(start);
    workspace.view.dispatch({ changes: { from: 0, insert: "New " } });
    const moved = workspace.view.state.selection;
    content.dispatchEvent(new Event("dragend", { bubbles: true }));
    expect(workspace.view.state.selection).toEqual(moved);
    // Source mode retains CodeMirror's ordinary text transfer semantics.
    workspace.setMode(false);
    workspace.view.dispatch({ selection: { anchor: 13, head: 17 } });
    transfer.setData.mockClear();
    content.dispatchEvent(start);
    expect(transfer.setData).toHaveBeenCalledWith("Text", "word");
    workspace.setMode(true);
    workspace.view.dispatch({ effects: StateEffect.appendConfig.of(EditorState.readOnly.of(true)) });
    content.dispatchEvent(start);
    content.dispatchEvent(new Event("dragend", { bubbles: true }));
    expect(workspace.view.state.selection.main.from).toBe(13);
  });

  it("combines bold and italic independently while revealing the active delimiters", () => {
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: "hello" }, selection: { anchor: 0, head: 5 } });
    click("bold");
    click("italic");
    expect(workspace.source).toBe("***hello***");
    expect(root.querySelector(".fm-strong")?.textContent).toContain("hello");
    expect(root.querySelector(".fm-emphasis")?.textContent).toContain("hello");
    expect(root.querySelector(".cm-content")?.textContent).toBe("***hello***");
    click("italic");
    expect(workspace.source).toBe("**hello**");
    click("bold");
    expect(workspace.source).toBe("hello");
  });

  it("toggles GFM strikethrough while preserving adjacent formatting and undo", () => {
    const source = "**Before** word [after](https://example.com)";
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: source }, selection: { anchor: 11, head: 15 } });
    click("strikethrough");
    expect(workspace.source).toBe("**Before** ~~word~~ [after](https://example.com)");
    expect(root.querySelector(".fm-strikethrough")?.textContent).toContain("word");
    expect(root.querySelector<HTMLButtonElement>('[data-action="strikethrough"]')?.getAttribute("aria-pressed")).toBe("true");
    click("undo");
    expect(workspace.source).toBe(source);
    click("redo");
    expect(workspace.source).toBe("**Before** ~~word~~ [after](https://example.com)");
    click("strikethrough");
    expect(workspace.source).toBe(source);
  });

  it("removes strikethrough from the first or last word without orphan tildes", () => {
    const source = "~~remove the stale claim~~";
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: source }, selection: { anchor: 2, head: 8 } });
    click("strikethrough");
    expect(workspace.source).toBe("remove ~~the stale claim~~");
    click("undo");
    expect(workspace.source).toBe(source);
    workspace.view.dispatch({ selection: { anchor: source.indexOf("claim"), head: source.indexOf("claim") + 5 } });
    click("strikethrough");
    expect(workspace.source).toBe("~~remove the stale~~ claim");
  });

  it("supports heading, inline toggles, lists, and no-selection placeholders", () => {
    workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: "hello" }, selection: { anchor: 0, head: 5 } });
    click("italic");
    expect(workspace.source).toBe("*hello*");
    click("italic");
    expect(workspace.source).toBe("hello");
    const select = root.querySelector<HTMLSelectElement>("select");
    if (!select) { throw new Error("Missing heading menu"); }
    select.value = "2";
    select.dispatchEvent(new Event("change"));
    expect(workspace.source).toBe("## hello");
    setHeading(workspace.view, 0);
    expect(workspace.source).toBe("hello");
    expect(() => setHeading(workspace.view, 7)).toThrow(RangeError);
    click("bullet");
    expect(workspace.source).toBe("- hello");
    click("ordered");
    expect(workspace.source).toBe("1. hello");
    click("ordered");
    expect(workspace.source).toBe("hello");
    workspace.view.dispatch({ selection: { anchor: 0 } });
    workspace.view.dispatch(inlineFormat(workspace.view.state, "**"));
    expect(workspace.source).toBe("**hello**");
    toggleList(workspace.view, false);
    click("bullet");
    expect(workspace.source).toBe("**hello**");
  });

  it("opens strict UTF-8 locally and downloads exact bytes without marking the original saved", async () => {
    await workspace.open(new File([""], "Café.md"));
    expect(workspace.source).toBe("# Imported\r\n\r\nCafé 🦊\n");
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector("[data-filename]")?.textContent).toBe("Café.md");
    click("download");
    expect(ports.download).toHaveBeenCalledWith("Café.md", workspace.source);
    workspace.view.dispatch({ changes: { from: 2, insert: "X" } });
    click("download");
    expect(workspace.dirty).toBe(true);
  });

  it("keeps the current buffer when discard is canceled or decoding fails", async () => {
    workspace.view.dispatch({ changes: { from: 0, insert: "new " } });
    const original = workspace.source;
    ports.confirmDiscard = vi.fn(() => false);
    await workspace.open(new File([""], "blocked.md"));
    expect(workspace.source).toBe(original);
    expect(ports.read).not.toHaveBeenCalled();
    ports.confirmDiscard = vi.fn(() => true);
    ports.read = vi.fn(async () => new Uint8Array([0xff]));
    await workspace.open(new File([""], "bad.md"));
    expect(workspace.source).toBe(original);
    expect(root.querySelector<HTMLElement>(".notice")?.hidden).toBe(false);
    ports.read = vi.fn(async () => { throw "unavailable"; });
    await workspace.open(new File([""], "bad.md"));
    expect(root.querySelector(".notice")?.textContent).toContain("could not be opened");
  });

  it("reports download failures, protects unsaved changes, and ignores unrelated clicks", () => {
    ports.download = vi.fn(() => { throw new Error("Download unavailable"); });
    click("download");
    expect(root.querySelector(".notice")?.textContent).toBe("Download unavailable");
    ports.download = vi.fn(() => { throw "failed"; });
    click("download");
    expect(root.querySelector(".notice")?.textContent).toBe("Download failed");
    root.querySelector(".page-caption")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);
    workspace.view.dispatch({ changes: { from: 0, insert: "new " } });
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
    const input = root.querySelector<HTMLInputElement>('input[type="file"]');
    input?.dispatchEvent(new Event("change"));
    click("open");
  });

  it("opens the actual chosen file through the input boundary", async () => {
    const file = new File([""], "Chosen.md");
    const input = root.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) { throw new Error("Missing file input"); }
    Object.defineProperty(input, "files", { value: [file] });
    input.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(root.querySelector("[data-filename]")?.textContent).toBe("Chosen.md"));
    expect(ports.read).toHaveBeenCalledWith(file);
  });
});

describe("snippet feedback", () => {
  it("reports empty, code, protected-table and oversized destinations without changing the document", () => {
    workspace.replaceDocument("keep.md", "Keep");
    expect(workspace.insertSnippet("\ufeff")).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("empty");
    workspace.replaceDocument("keep.md", "```js\ncode\n```");
    workspace.view.dispatch({ selection: { anchor: 7 } });
    expect(workspace.insertSnippet("Text")).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("outside code");
    workspace.replaceDocument("keep.md", "| A |\n| --- |\n| row |");
    expect(workspace.insertSnippet("Text")).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("editable text");
    workspace.replaceDocument("keep.md", "Keep");
    expect(workspace.insertSnippet("x".repeat(2 * 1024 * 1024))).toBe(false);
    expect(workspace.source).toBe("Keep");
    expect(root.querySelector(".notice")?.textContent).toContain("2 MiB");
  });
});

it("navigates header actions without editing, routes commands and closes menus while files are busy", () => {
  const original = workspace.source;
  const files = root.querySelector<HTMLButtonElement>('[data-header-menu="file"]')!;
  const menu = root.querySelector<HTMLElement>("#header-file-menu")!;
  const key = (target: HTMLElement, value: string, shiftKey = false) => target.dispatchEvent(new KeyboardEvent("keydown", { key: value, shiftKey, bubbles: true }));
  files.click();
  expect(document.activeElement).toBe(menu.querySelector('[data-action="open"]'));
  key(document.activeElement as HTMLElement, "ArrowUp");
  expect(document.activeElement).toBe(menu.querySelector('[data-action="download"]'));
  key(document.activeElement as HTMLElement, "Escape");
  expect(document.activeElement).toBe(files);
  key(files, "ArrowUp");
  expect(document.activeElement).toBe(menu.querySelector('[data-action="download"]'));
  key(document.activeElement as HTMLElement, "Tab");
  expect(menu.hidden).toBe(true);
  expect(document.activeElement).toBe(root.querySelector("select"));
  files.click(); root.querySelector<HTMLElement>(".breadcrumb")!.click();
  expect(menu.hidden).toBe(true);
  files.click(); workspace.view.focus();
  expect(menu.hidden).toBe(true);
  files.click(); workspace.setFileBusy(true);
  expect(menu.hidden).toBe(true); expect(files.disabled).toBe(true);
  key(files, "ArrowDown"); expect(menu.hidden).toBe(true);
  workspace.setFileBusy(false);
  const command = vi.fn(); workspace.configureFiles(command, () => {}, () => {});
  root.querySelector<HTMLElement>("[data-export-control]")!.hidden = false;
  const html = root.querySelector<HTMLButtonElement>('[data-action="export-html"]')!; html.hidden = false;
  const exportTrigger = root.querySelector<HTMLButtonElement>('[data-header-menu="export"]')!;
  files.click(); exportTrigger.click(); expect(menu.hidden).toBe(true);
  html.click(); expect(command).toHaveBeenCalledWith("export-html");
  expect(root.querySelector<HTMLElement>("#header-export-menu")!.hidden).toBe(true);
  expect(workspace.source).toBe(original); expect(workspace.dirty).toBe(false);
});

it("retains a header action through WebKit mouse-down blur and routes the click", () => {
  const command = vi.fn(); workspace.configureFiles(command, () => {}, () => {});
  const trigger = root.querySelector<HTMLButtonElement>('[data-header-menu="file"]')!;
  const menu = root.querySelector<HTMLElement>("#header-file-menu")!;
  const save = root.querySelector<HTMLButtonElement>('[data-action="save-as"]')!;
  save.hidden = false;
  trigger.click();
  const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 });
  save.dispatchEvent(down);
  // Model WebKit's default mouse-down blur only when the component permits it.
  if (!down.defaultPrevented) { document.activeElement?.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null })); }
  expect(menu.hidden).toBe(false);
  save.click();
  expect(command).toHaveBeenCalledOnce(); expect(command).toHaveBeenCalledWith("save-as");
  expect(menu.hidden).toBe(true);
  expect(workspace.dirty).toBe(false);
});
