// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { undo, redo } from "@codemirror/commands";
import { Workspace } from "./workspace";

let root: HTMLDivElement;
let workspace: Workspace;

/** Mount a workspace with no native file side effects. */
function mount(): void {
  root = document.createElement("div");
  document.body.append(root);
  workspace = new Workspace(root, { read: vi.fn(), download: vi.fn(), confirmDiscard: () => true });
}

/** Activate trusted sidebar controls through their public DOM. */
function click(selector: string): void { root.querySelector<HTMLButtonElement>(selector)!.click(); }

beforeEach(() => { localStorage.clear(); mount(); });
afterEach(() => { workspace.destroy(); root.remove(); vi.restoreAllMocks(); localStorage.clear(); });

describe("sidebar outline", () => {
  it("alternates recent/outline, hides and restores presentation without saving source or filenames", () => {
    workspace.replaceDocument("private-title.md", "# Secret heading\n");
    click('[data-sidebar-view="outline"]');
    expect(root.querySelector<HTMLElement>(".recent-files")!.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>(".document-outline")!.hidden).toBe(false);
    click("[data-sidebar-toggle]");
    expect(root.querySelector<HTMLElement>("#sidebar-content")!.hidden).toBe(true);
    expect(root.querySelector("[data-sidebar-toggle]")!.getAttribute("aria-expanded")).toBe("false");
    expect(JSON.parse(localStorage.getItem("foldmark.sidebar")!)).toEqual({ view: "outline", collapsed: true });
    expect(localStorage.getItem("foldmark.sidebar")).not.toContain("Secret");
    workspace.destroy(); root.remove(); mount();
    expect(root.querySelector<HTMLElement>("#sidebar-content")!.hidden).toBe(true);
    click('[data-sidebar-view="recent"]');
    expect(root.querySelector<HTMLElement>("#sidebar-content")!.hidden).toBe(false);
    expect(root.querySelector<HTMLElement>(".recent-files")!.hidden).toBe(false);
    expect(root.querySelector<HTMLElement>(".document-outline")!.hidden).toBe(true);
  });

  it("navigates duplicate headings in both modes without changing raw Markdown or edit history", () => {
    const original = "\ufeff# Same\r\n\r\nBody\r\n\r\n# Same\r\n";
    workspace.replaceDocument("Source.md", original);
    workspace.view.dispatch({ changes: { from: workspace.view.state.doc.length, insert: "Edited" } });
    const edited = workspace.source;
    click('[data-sidebar-view="outline"]');
    for (const visual of [true, false]) {
      workspace.setMode(visual);
      root.querySelectorAll<HTMLButtonElement>("[data-outline-from]")[1]!.click();
      expect(workspace.view.state.selection.main.head).toBe(workspace.view.state.doc.toString().lastIndexOf("Same"));
      expect(root.querySelector('[aria-current="location"]')?.textContent).toBe("Same");
      expect(workspace.source).toBe(edited);
    }
    expect(undo(workspace.view)).toBe(true);
    expect(workspace.source).toBe(original);
    expect(redo(workspace.view)).toBe(true);
    expect(workspace.source).toBe(edited);
  });

  it("updates after rename, undo, replacement and recovery, including changes while hidden", () => {
    workspace.replaceDocument("A.md", "# First");
    click('[data-sidebar-view="outline"]');
    workspace.view.dispatch({ changes: { from: 2, to: 7, insert: "Renamed" } });
    expect(root.querySelector("[data-outline-list]")!.textContent).toBe("Renamed");
    undo(workspace.view);
    expect(root.querySelector("[data-outline-list]")!.textContent).toBe("First");
    click("[data-sidebar-toggle]");
    workspace.replaceDocument("B.md", "No headings");
    click('[data-sidebar-view="outline"]');
    expect(root.querySelector("[data-outline-list]")!.children).toHaveLength(0);
    expect(root.querySelector<HTMLElement>("[data-outline-empty]")!.hidden).toBe(false);
    workspace.restoreDraft("Recovered.md", "## Recovered");
    expect(root.querySelector("[data-outline-list]")!.textContent).toBe("Recovered");
  });

  it("omits recognized metadata and renders untrusted heading text without HTML injection", () => {
    workspace.replaceDocument("A.md", '---\ntitle: Metadata\n---\n\n# <img src=x onerror=alert(1)>\n\n## Actual');
    click('[data-sidebar-view="outline"]');
    const list = root.querySelector("[data-outline-list]")!;
    expect(list.children).toHaveLength(2);
    expect(list.textContent).toContain("<img src=x onerror=alert(1)>");
    expect(list.querySelector("img")).toBeNull();
  });

  it("supports the outline shortcut, arrows and Escape, and blocks navigation during file operations", () => {
    workspace.replaceDocument("A.md", "# First\n\n## Second");
    const key = new KeyboardEvent("keydown", { code: "KeyO", key: "o", metaKey: true, altKey: true, bubbles: true, cancelable: true });
    workspace.view.contentDOM.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(true);
    const buttons = root.querySelectorAll<HTMLButtonElement>("[data-outline-from]");
    expect(document.activeElement).toBe(buttons[0]);
    buttons[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(buttons[1]);
    buttons[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(document.activeElement).toBe(buttons[0]);
    buttons[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(document.activeElement).toBe(buttons[1]);
    buttons[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(document.activeElement).toBe(buttons[0]);
    buttons[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(workspace.view.hasFocus).toBe(true);
    workspace.setFileBusy(true);
    expect(buttons[1]!.disabled).toBe(true);
    workspace.view.contentDOM.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyO", metaKey: true, altKey: true, bubbles: true }));
    expect(root.querySelector<HTMLElement>("#sidebar-content")!.hidden).toBe(false);
    workspace.setFileBusy(false);
    workspace.view.contentDOM.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyO", metaKey: true, altKey: true, bubbles: true }));
    expect(root.querySelector<HTMLElement>("#sidebar-content")!.hidden).toBe(true);
  });

  it("keeps editing usable when preference reads/writes fail and surfaces native recent loading errors", async () => {
    workspace.destroy(); root.remove();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    mount();
    workspace.replaceDocument("A.md", "# Heading");
    click('[data-sidebar-view="outline"]');
    expect(root.querySelector("[data-outline-list]")!.textContent).toBe("Heading");
    workspace.configureRecent(async () => { throw new Error("Recent unavailable"); });
    click('[data-sidebar-view="recent"]');
    await vi.waitFor(() => expect(root.querySelector(".notice")!.textContent).toContain("Recent unavailable"));
    expect(workspace.source).toBe("# Heading");
  });

  it("ignores malformed preferences and restores a visible outline after remount", () => {
    workspace.destroy(); root.remove(); localStorage.setItem("foldmark.sidebar", "not JSON"); mount();
    click('[data-sidebar-view="outline"]');
    workspace.destroy(); root.remove(); mount();
    expect(root.querySelector('[data-sidebar-view="outline"]')!.getAttribute("aria-pressed")).toBe("true");
    expect(root.querySelector<HTMLElement>("#sidebar-content")!.hidden).toBe(false);
  });
});
