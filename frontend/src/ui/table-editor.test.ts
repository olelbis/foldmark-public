// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { undo, redo } from "@codemirror/commands";
import { Workspace } from "./workspace";

let root: HTMLDivElement;
let workspace: Workspace;
const original = "\ufeffBefore\r\n\r\n| A | B |\r\n| --- | ---: |\r\n| x |  |\r\n\r\nAfter";
/** Select existing cells via the same buttons used by the native webview. */
function cell(row = 1, column = 1): HTMLButtonElement {
  return root.querySelector<HTMLButtonElement>(`[data-table-row="${row}"][data-table-column="${column}"]`)!;
}
/** Read trusted controls without bypassing their public DOM events. */
function control<T extends HTMLElement>(selector: string): T { return root.querySelector<T>(selector)!; }
/** Submit the cell form using the actual form event. */
function submit(): void { control<HTMLFormElement>(".table-popover").requestSubmit(); }
beforeEach(() => {
  root = document.createElement("div"); document.body.append(root);
  workspace = new Workspace(root, { read: vi.fn(), download: vi.fn(), confirmDiscard: () => true });
  workspace.replaceDocument("table.md", original);
});
afterEach(() => { workspace.destroy(); root.remove(); });

it("opens an empty cell, applies text and alignment, retains mode and Undo/Redo", () => {
  cell().click();
  const text = control<HTMLTextAreaElement>("[data-table-content]");
  expect(document.activeElement).toBe(text);
  expect(text.value).toBe("");
  expect(control<HTMLSelectElement>("[data-table-alignment]").value).toBe("right");
  text.value = "日本 **ready**";
  control<HTMLSelectElement>("[data-table-alignment]").value = "center";
  submit();
  expect(workspace.source).toBe(original.replace("---: |", ":---: |").replace("| x |  |", "| x |  日本 **ready**|"));
  expect(control<HTMLFormElement>(".table-popover").hidden).toBe(true);
  expect(document.activeElement).toBe(cell());
  expect(control('[data-mode="visual"]').getAttribute("aria-pressed")).toBe("true");
  undo(workspace.view); expect(workspace.source).toBe(original);
  redo(workspace.view); expect(cell().querySelector("strong")?.textContent).toBe("ready");
});

it("cancels by Escape, applies by Enter, and leaves IME Enter untouched", () => {
  cell(0, 0).click();
  const text = control<HTMLTextAreaElement>("[data-table-content]"); text.value = "discard";
  text.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  expect(workspace.source).toBe(original); expect(document.activeElement).toBe(cell(0, 0));
  cell(0, 0).click(); text.value = "new header";
  text.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }));
  expect(workspace.source).toBe(original);
  text.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  expect(workspace.source).toBe(original.replace("| A |", "| new header |"));
});

it("shows safe validation, rejects a stale draft and closes on mode/file/busy transitions", () => {
  cell().click(); control<HTMLTextAreaElement>("[data-table-content]").value = "two\nlines"; submit();
  expect(control("[data-table-error]").textContent).toContain("one line"); expect(workspace.source).toBe(original);
  workspace.view.dispatch({ changes: { from: 0, insert: "Changed " } });
  submit(); expect(root.textContent).toContain("select the table cell again");
  expect(control<HTMLFormElement>(".table-popover").hidden).toBe(true);
  cell().click(); workspace.setMode(false);
  expect(control<HTMLFormElement>(".table-popover").hidden).toBe(true);
  workspace.setMode(true); cell().click(); workspace.setFileBusy(true);
  expect(control<HTMLFormElement>(".table-popover").hidden).toBe(true); expect(cell().disabled).toBe(true);
  workspace.setFileBusy(false); cell().click(); workspace.restoreDraft("recovered.md", original);
  expect(control<HTMLFormElement>(".table-popover").hidden).toBe(true);
  cell().click(); workspace.replaceDocument("other.md", "Other");
  expect(control<HTMLFormElement>(".table-popover").hidden).toBe(true);
});

it("refreshes cell source positions after preceding edits and leaves no-op Apply clean", () => {
  workspace.view.dispatch({ changes: { from: 0, insert: "Prefix " } });
  cell(1, 0).click(); expect(control<HTMLTextAreaElement>("[data-table-content]").value).toBe("x");
  submit(); undo(workspace.view); expect(workspace.source).toBe(original);
  cell(0, 0).click(); control<HTMLButtonElement>('[data-action="table-cancel"]').click();
  expect(workspace.dirty).toBe(false);
  cell(0, 0).click(); submit(); expect(workspace.dirty).toBe(false);
});

it("keeps document history shortcuts and Escape available while a cell button owns focus", () => {
  cell(0, 0).click(); control<HTMLTextAreaElement>("[data-table-content]").value = "Changed"; submit();
  const changed = workspace.source;
  cell(0, 0).dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true, bubbles: true, cancelable: true }));
  expect(workspace.source).toBe(original);
  cell(0, 0).dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true, shiftKey: true, bubbles: true, cancelable: true }));
  expect(workspace.source).toBe(changed);
  undo(workspace.view);
  cell(0, 0).dispatchEvent(new KeyboardEvent("keydown", { key: "y", ctrlKey: true, bubbles: true, cancelable: true }));
  expect(workspace.source).toBe(changed);
  cell(0, 0).focus(); cell(0, 0).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  expect(workspace.view.hasFocus).toBe(true);
});

/** Type into the actual draft field and retain the selection before clicking its toolbar. */
function draftText(value: string, from = 0, to = value.length): HTMLTextAreaElement {
  const field = control<HTMLTextAreaElement>("[data-table-content]"); field.value = value;
  field.setSelectionRange(from, to); field.dispatchEvent(new Event("input", { bubbles: true })); return field;
}
/** Activate a local cell toolbar command without touching the document toolbar. */
function cellAction(action: string): void { control<HTMLButtonElement>(`[data-action="cell-${action}"]`).click(); }

it("formats new cell text with visible controls, preview and draft history before one document Apply", () => {
  cell().click(); const field = draftText("Ready now", 0, 5);
  cellAction("bold"); expect(field.value).toBe("**Ready** now");
  expect(control(".table-cell-preview strong").textContent).toBe("Ready");
  expect(workspace.source).toBe(original); expect(workspace.dirty).toBe(false);
  cellAction("undo"); expect(field.value).toBe("Ready now");
  cellAction("redo"); expect(field.value).toBe("**Ready** now");
  field.setSelectionRange(10, 13); cellAction("italic");
  expect(control(".table-cell-preview em").textContent).toBe("now");
  submit(); expect(workspace.source).toContain("**Ready** *now*");
  undo(workspace.view); expect(workspace.source).toBe(original);
  redo(workspace.view); expect(cell().querySelector("strong")?.textContent).toBe("Ready");
});

it("adds and edits a link only inside the draft, rejects unsafe schemes and cancels link fields", () => {
  cell().click(); const field = draftText("Read guide", 5, 10); cellAction("link");
  expect(control<HTMLInputElement>("[data-cell-link-label]").value).toBe("guide");
  control<HTMLInputElement>("[data-cell-link-url]").value = "javascript:alert(1)"; cellAction("link-apply");
  expect(control("[data-table-error]").textContent).toContain("Only http"); expect(field.value).toBe("Read guide");
  control<HTMLInputElement>("[data-cell-link-url]").value = "https://example.com"; cellAction("link-apply");
  expect(field.value).toBe("Read [guide](https://example.com)");
  expect(control(".table-cell-preview .fm-link").textContent).toBe("guide");
  expect(root.querySelector(".table-cell-preview a")).toBeNull(); expect(workspace.source).toBe(original);
  field.setSelectionRange(8, 8); cellAction("link");
  expect(control<HTMLInputElement>("[data-cell-link-url]").value).toBe("https://example.com");
  cellAction("link-cancel"); expect(field.value).toContain("https://example.com");
  control<HTMLButtonElement>('[data-action="table-cancel"]').click(); expect(workspace.source).toBe(original);
  cell().click(); draftText("Guide"); cellAction("link");
  control<HTMLInputElement>("[data-cell-link-url]").value = "https://example.org";
  submit(); expect(workspace.source).toContain("[Guide](https://example.org)");
  undo(workspace.view); expect(workspace.source).toBe(original);
});

it("supports draft formatting shortcuts, safe previews and Escape within pending link fields", () => {
  cell().click(); const field = draftText("Ready", 0, 5);
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "b", metaKey: true, bubbles: true, cancelable: true }));
  expect(field.value).toBe("**Ready**");
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true }));
  expect(field.value).toBe("Ready");
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "y", ctrlKey: true, bubbles: true, cancelable: true }));
  expect(field.value).toBe("**Ready**");
  draftText("<img src=x onerror=alert(1)> | plain");
  expect(root.querySelector(".table-cell-preview img")).toBeNull();
  expect(control(".table-cell-preview").textContent).toBe("<img src=x onerror=alert(1)> | plain");
  cellAction("link"); control<HTMLInputElement>("[data-cell-link-url]").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  expect(control<HTMLElement>(".cell-link-fields").hidden).toBe(true);
  expect(control<HTMLFormElement>(".table-popover").hidden).toBe(false);
  expect(workspace.source).toBe(original);
});
