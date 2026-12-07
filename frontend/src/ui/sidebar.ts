// SPDX-License-Identifier: GPL-3.0-only
import type { Text } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { documentHeadings } from "../editor/outline";
import type { OutlineHeading } from "../editor/outline";
import { exportMetadata } from "./export-metadata";

const preferenceKey = "foldmark.sidebar";
type SidebarView = "recent" | "outline";

/** Own the sidebar's local presentation and read-only heading navigation. */
export class SidebarNavigation {
  private selected: SidebarView = "recent";
  private collapsed = false;
  private busy = false;
  private headings: OutlineHeading[] = [];
  private document?: Text;
  private active?: HTMLButtonElement;
  private loadRecent?: () => void;
  private readonly panel: HTMLElement;
  private readonly recent: HTMLElement;
  private readonly outline: HTMLElement;
  private readonly list: HTMLOListElement;
  private readonly toggle: HTMLButtonElement;

  /** Restore only view/visibility, keeping document content and file paths out of storage. */
  constructor(private readonly root: HTMLElement, private readonly editor: EditorView) {
    this.panel = root.querySelector<HTMLElement>("#sidebar-content")!;
    this.recent = root.querySelector<HTMLElement>(".recent-files")!;
    this.outline = root.querySelector<HTMLElement>(".document-outline")!;
    this.list = root.querySelector<HTMLOListElement>("[data-outline-list]")!;
    this.toggle = root.querySelector<HTMLButtonElement>("[data-sidebar-toggle]")!;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
      if (saved && typeof saved === "object" && "view" in saved && (saved.view === "recent" || saved.view === "outline")) {
        this.selected = saved.view;
        this.collapsed = "collapsed" in saved && saved.collapsed === true;
      }
    } catch { /* Unavailable or damaged preferences must never prevent writing. */ }
    root.addEventListener("click", this.onClick);
    document.addEventListener("keydown", this.onKeydown);
    this.renderPresentation();
  }

  /** Install native recent-file loading; the browser keeps its explanatory empty state. */
  configureRecent(load: () => void): void {
    this.loadRecent = load;
    if (this.selected === "recent" && !this.collapsed) { load(); }
  }

  /** Rebuild headings only when visible and changed; caret feedback does not reparse the file. */
  refresh(): void {
    if (this.collapsed || this.selected !== "outline") { return; }
    if (this.document !== this.editor.state.doc) {
      this.document = this.editor.state.doc;
      const source = this.document.toString();
      const body = exportMetadata(source).body;
      this.headings = documentHeadings(this.editor.state, source.length - body.length);
      const fragment = document.createDocumentFragment();
      for (const heading of this.headings) {
        const item = document.createElement("li");
        item.style.setProperty("--heading-depth", String(heading.level - 1));
        item.setAttribute("aria-level", String(heading.level));
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = heading.label;
        button.title = heading.label;
        button.dataset.outlineFrom = String(heading.from);
        button.disabled = this.busy;
        item.append(button);
        fragment.append(item);
      }
      this.list.replaceChildren(fragment);
      this.outline.querySelector<HTMLElement>("[data-outline-empty]")!.hidden = this.headings.length > 0;
      this.active = undefined;
    }
    const position = this.editor.state.selection.main.head;
    const current = this.headings.findLast(heading => heading.from <= position);
    this.active?.removeAttribute("aria-current");
    this.active = current ? this.list.querySelector<HTMLButtonElement>(`[data-outline-from="${current.from}"]`) ?? undefined : undefined;
    this.active?.setAttribute("aria-current", "location");
  }

  /** Disable sidebar navigation and shortcuts while native file operations are pending. */
  setBusy(busy: boolean): void {
    this.busy = busy;
    for (const button of this.root.querySelectorAll<HTMLButtonElement>(".sidebar-navigation button")) { button.disabled = busy; }
  }

  /** Release only this workspace's listeners. */
  destroy(): void {
    this.root.removeEventListener("click", this.onClick);
    document.removeEventListener("keydown", this.onKeydown);
  }

  /** Expose one selected view and collapse state to mouse, keyboard and accessibility APIs. */
  private renderPresentation(): void {
    if (this.collapsed && this.panel.contains(document.activeElement)) { this.toggle.focus(); }
    this.panel.hidden = this.collapsed;
    this.recent.hidden = this.selected !== "recent";
    this.outline.hidden = this.selected !== "outline";
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-sidebar-view]")) {
      button.setAttribute("aria-pressed", String(button.dataset.sidebarView === this.selected));
    }
    this.toggle.setAttribute("aria-expanded", String(!this.collapsed));
    this.toggle.setAttribute("aria-label", this.collapsed ? "Show sidebar panel" : "Hide sidebar panel");
    this.toggle.textContent = this.collapsed ? "+" : "−";
    this.refresh();
    if (!this.collapsed && this.selected === "recent") { this.loadRecent?.(); }
  }

  /** Persist presentation only; blocked storage is a session-only preference. */
  private savePresentation(): void {
    try { localStorage.setItem(preferenceKey, JSON.stringify({ view: this.selected, collapsed: this.collapsed })); }
    catch { /* Editing and navigation remain usable without persistent preferences. */ }
    this.renderPresentation();
  }

  /** Navigate by source position without creating a document change or an Undo event. */
  private readonly onClick = (event: MouseEvent): void => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    if (!button || this.busy) { return; }
    const view = button.dataset.sidebarView;
    if (view === "recent" || view === "outline") {
      this.selected = view;
      this.collapsed = false;
      this.savePresentation();
    } else if (button.hasAttribute("data-sidebar-toggle")) {
      this.collapsed = !this.collapsed;
      this.savePresentation();
    } else if (button.dataset.outlineFrom !== undefined) {
      const heading = this.headings.find(item => item.from === Number(button.dataset.outlineFrom));
      if (!heading) { return; }
      this.editor.dispatch({ selection: { anchor: heading.anchor }, effects: EditorView.scrollIntoView(heading.anchor, { y: "start", yMargin: 32 }) });
      this.editor.focus();
    }
  };

  /** Toggle Outline from anywhere in this workspace using the physical O key on macOS. */
  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.target instanceof Node && event.target !== document.body && !this.root.contains(event.target)) { return; }
    if ((event.metaKey || event.ctrlKey) && event.altKey && !event.shiftKey && (event.code === "KeyO" || event.key.toLowerCase() === "o")) {
      event.preventDefault();
      if (this.busy) { return; }
      this.collapsed = this.selected === "outline" && !this.collapsed;
      this.selected = "outline";
      this.savePresentation();
      if (!this.collapsed) { this.list.querySelector<HTMLButtonElement>("button")?.focus(); }
      return;
    }
    if (!(event.target instanceof HTMLButtonElement) || !this.list.contains(event.target)) { return; }
    if (event.key === "Escape") { event.preventDefault(); this.editor.focus(); return; }
    const items = Array.from(this.list.querySelectorAll<HTMLButtonElement>("button"));
    const index = items.indexOf(event.target);
    const next = event.key === "ArrowDown" ? Math.min(index + 1, items.length - 1) : event.key === "ArrowUp" ? Math.max(index - 1, 0) : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
    if (next >= 0) { event.preventDefault(); if (!this.busy) { items[next]?.focus(); } }
  };
}
