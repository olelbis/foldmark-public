// SPDX-License-Identifier: GPL-3.0-only
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, drawSelection } from "@codemirror/view";
import type { ViewUpdate } from "@codemirror/view";
import { defaultKeymap, historyKeymap, isolateHistory, undo, redo } from "@codemirror/commands";
import { syntaxTree } from "@codemirror/language";
import { documentState, rawSource } from "../editor/document";
import { decodeMarkdown, fitsMarkdownByteLimit, markdownFilename, normalizeSource } from "../editor/source";
import { applyLink, applyReferenceLink, formatInline, indentListItem, insertHorizontalRule, linkTarget, setHeading, toggleList, toggleQuote, toggleTaskList } from "../editor/commands";
import type { LinkTarget } from "../editor/commands";
import { visualInput } from "../editor/input";
import { sourceListInput } from "../editor/block-edit";
import { activeFormatting, formattingLabel } from "../editor/formatting";
import { preserveTaskOnDelete } from "../editor/tasks";
import { visualDragFormatting } from "../editor/drag";
import { visualFormatting, visualImageResolver, visualCodeCopy, tableCellPreview, tableEditBlocked } from "../editor/visual";
import type { VisualImageResolver, VisualCodeCopy } from "../editor/visual";
import { canInsertHardLineBreak, insertHardLineBreak } from "../editor/breaks";
import { applyCodeBlock, codeBlockHasFormatting, codeBlockTarget, selectionTouchesCode } from "../editor/code";
import type { CodeBlockTarget } from "../editor/code";
import { findMatches, findVisibleMatches, firstMatchAtOrAfter } from "../editor/search";
import type { SearchMatch } from "../editor/search";
import { workspaceShell } from "./shell";
import { SidebarNavigation } from "./sidebar";
import { HeaderMenus } from "./header-menus";
import { AboutPanel } from "./about";
import { CellDraft } from "../editor/cell-draft";
import { applyTableCell, editableTable } from "../editor/table-edit";
import type { TableCellTarget } from "../editor/table-edit";
import type { TableAlignment } from "../editor/table";
import { countWords } from "../editor/word-count";
import { insertMarkdownSnippet } from "../editor/snippets";
import type { WorkspacePorts } from "./browser";

/** A safe sample doubles as the initial editable document, never an app screenshot mockup. */
export const sampleDocument = `# A quiet place to write\n\nEvery idea starts with a little space. Make this one yours.\n\n## Let the words lead\n\nSelect a word and try **bold** or *emphasis*. Use the toolbar, or write Markdown as you go.\n\n- Make room for a new thought\n- See where it takes you\n\n> The words are yours. The format stays open.\n\n## A small beginning\n\nOpen a Markdown file to keep writing, or download this page and take it with you.\n`;

/** Native commands share toolbar/menu routing while the browser retains import/download. */
export type FileCommand = "new" | "new-from-template" | "open" | "save" | "save-as" | "copy-formatted" | "export-html" | "export-pdf";

/** Own the editor lifecycle and user actions while keeping the file boundary injectable. */
export class Workspace {
  readonly view: EditorView;
  private readonly sidebar: SidebarNavigation;
  private readonly headerMenus: HeaderMenus;
  private readonly about: AboutPanel;
  private readonly mode = new Compartment();
  private readonly editing = new Compartment();
  private readonly imageResolution = new Compartment();
  private readonly codeCopy = new Compartment();
  private busy = false;
  private nativeCloseApproved = false;
  private fileCommand?: (command: FileCommand) => void;
  private imageCommand?: () => void;
  private snippetCommand?: () => void;
  private resolveImage: VisualImageResolver | null = null;
  private copyCode: VisualCodeCopy | null = null;
  private stateChanged?: () => void;
  private readonly cleanups: (() => void)[] = [];
  private filename = "Scratchpad.md";
  private baseline: string | null = sampleDocument;
  private recoveryStatus: "pending" | "saved" | "error" | null = null;
  private visual = true;
  private readonly input: HTMLInputElement;
  private readonly documentPane: HTMLElement;
  private readonly navigationObserver: ResizeObserver;
  private tableDraft?: { readonly target: TableCellTarget; readonly source: EditorState["doc"]; readonly trigger: HTMLButtonElement; readonly cell: CellDraft };
  private tableLinkDraft?: { readonly target: LinkTarget; readonly source: string };
  private linkDraft?: { readonly target: LinkTarget; readonly source: string };
  private codeDraft?: { readonly target: CodeBlockTarget; readonly source: string };
  private pasteDraft?: { readonly text: string; readonly from: number; readonly to: number; readonly source: string };
  private searchMatches: SearchMatch[] = [];
  private searchIndex = -1;
  private searchFeedback = "";

  /** Mount trusted controls and one persistent editor with a shared undo history. */
  constructor(private readonly root: HTMLElement, private readonly ports: WorkspacePorts) {
    root.innerHTML = workspaceShell();
    this.input = this.element<HTMLInputElement>('input[type="file"]');
    this.documentPane = this.element<HTMLElement>(".main-panel");
    this.view = new EditorView({
      state: this.createState(sampleDocument),
      parent: this.element<HTMLElement>("#editor"),
    });
    this.sidebar = new SidebarNavigation(root, this.view);
    this.headerMenus = new HeaderMenus(this.element(".file-actions"), () => this.closeInsertMenu(), () => this.element<HTMLSelectElement>("select").focus());
    this.about = new AboutPanel(root);
    this.updateStatus();
    this.updateFormatting();
    // Content and window size can both change whether the pane has somewhere to jump.
    this.navigationObserver = new ResizeObserver(this.updateNavigation);
    this.navigationObserver.observe(this.documentPane);
    this.navigationObserver.observe(this.element<HTMLElement>(".document-panel"));
    this.documentPane.addEventListener("scroll", this.updateNavigation);
    window.addEventListener("resize", this.updateNavigation);
    this.updateNavigation();
    root.addEventListener("click", this.onClick);
    root.addEventListener("keydown", this.onTableCellKeydown);
    this.element<HTMLElement>(".insert-control").addEventListener("keydown", this.onInsertKeydown);
    document.addEventListener("click", this.onDocumentClick);
    this.input.addEventListener("change", this.onFileChange);
    this.element<HTMLSelectElement>("select").addEventListener("change", this.onHeadingChange);
    this.element<HTMLTextAreaElement>("[data-table-content]").addEventListener("input", this.onTableInput);
    this.element<HTMLTextAreaElement>("[data-table-content]").addEventListener("select", this.onTableSelection);
    this.element<HTMLFormElement>(".table-popover").addEventListener("submit", this.onTableSubmit);
    this.element<HTMLFormElement>(".table-popover").addEventListener("keydown", this.onTableKeydown);
    this.element<HTMLFormElement>(".link-popover").addEventListener("submit", this.onLinkSubmit);
    this.element<HTMLFormElement>(".link-popover").addEventListener("keydown", this.onLinkKeydown);
    this.element<HTMLFormElement>(".code-popover").addEventListener("submit", this.onCodeSubmit);
    this.element<HTMLFormElement>(".code-popover").addEventListener("keydown", this.onCodeKeydown);
    this.element<HTMLElement>(".paste-popover").addEventListener("keydown", this.onPasteKeydown);
    this.element<HTMLFormElement>(".search-panel").addEventListener("submit", this.onSearchSubmit);
    this.element<HTMLFormElement>(".search-panel").addEventListener("keydown", this.onSearchKeydown);
    this.element<HTMLInputElement>("[data-search-query]").addEventListener("input", this.onSearchInput);
    this.element<HTMLInputElement>("[data-search-case]").addEventListener("change", this.onSearchInput);
    window.addEventListener("beforeunload", this.onBeforeUnload);
  }

  /** Read the exact current Markdown, including BOM and untouched line endings. */
  get source(): string {
    return this.view.state.field(rawSource);
  }

  /** Return the displayed basename without exposing the native document path. */
  get name(): string { return this.filename; }

  /** Return whether the buffer differs from the last opened document. */
  get dirty(): boolean {
    return this.baseline === null || this.source !== this.baseline;
  }

  /** Replace the document only after decoding succeeds and discard is authorized. */
  async open(file: File): Promise<void> {
    try {
      if (this.dirty && !this.ports.confirmDiscard()) {
        return;
      }
      const source = decodeMarkdown(await this.ports.read(file));
      this.replaceDocument(markdownFilename(file.name), source);
    } catch (error) {
      this.showNotice(error instanceof Error ? error.message : "The document could not be opened");
    } finally {
      this.input.value = "";
    }
  }

  /** Replace a successfully opened/new document and reset its independent history. */
  replaceDocument(name: string, source: string): void {
    this.headerMenus.close();
    this.closeTableEditor();
    this.closeInsertMenu();
    this.closeLinkEditor();
    this.closeCodeEditor();
    this.closePasteEditor();
    this.closeSearch();
    this.filename = name;
    this.baseline = source;
    this.view.setState(this.createState(source));
    this.sidebar.refresh();
    this.documentPane.scrollTop = 0;
    this.updateNavigation();
    this.refreshFilename();
    this.showNotice("");
    this.updateStatus();
    this.updateFormatting();
  }

  /** Load a recovered draft without claiming it was saved to any original file. */
  restoreDraft(name: string, source: string): void {
    this.headerMenus.close();
    this.closeTableEditor();
    this.closeInsertMenu();
    this.closeLinkEditor();
    this.closeCodeEditor();
    this.closePasteEditor();
    this.closeSearch();
    this.filename = name;
    this.baseline = null;
    this.view.setState(this.createState(source));
    this.sidebar.refresh();
    this.documentPane.scrollTop = 0;
    this.updateNavigation();
    this.refreshFilename();
    this.showNotice("");
    this.updateStatus();
    this.updateFormatting();
  }

  /** Mark only the acknowledged snapshot saved; edits made during an async save stay dirty. */
  markSaved(name: string, source: string): void {
    this.filename = name;
    this.baseline = source;
    this.refreshFilename();
    this.refreshImages();
    this.updateStatus();
  }

  /** Show whether the latest unsaved native source has reached the private draft store. */
  setRecoveryStatus(status: "pending" | "saved" | "error" | null): void {
    this.recoveryStatus = status;
    this.refreshStatusText();
  }

  /** Install the native controller and release its menu subscriptions with this editor. */
  configureFiles(command: (action: FileCommand) => void, changed: () => void, cleanup: () => void): void {
    this.fileCommand = command;
    this.stateChanged = changed;
    this.cleanups.push(cleanup);
  }

  /** Show the native build identity without replacing or editing the current document. */
  showAbout(identifier: string): void {
    if (this.busy) { return; }
    this.headerMenus.close();
    this.closeInsertMenu();
    this.about.show(identifier);
  }

  /** Load native recent files when their sidebar view opens, with visible error feedback. */
  configureRecent(load: () => Promise<void>): void {
    this.sidebar.configureRecent(() => { void load().catch(error => this.showNotice(String(error))); });
  }

  /** Enable native image insertion and refresh previews after file identity changes. */
  configureImages(command: () => void, resolve: VisualImageResolver): void {
    this.imageCommand = command;
    this.resolveImage = resolve;
    this.element<HTMLButtonElement>('[data-action="image"]').hidden = false;
    this.refreshImages();
  }

  /** Show the native snippet chooser in Insert without adding a browser file capability. */
  configureSnippets(command: () => void): void {
    this.snippetCommand = command;
    this.element<HTMLButtonElement>('[data-action="snippet"]').hidden = false;
  }

  /** Insert selected file contents through the editor's preservation and one-step history rules. */
  insertSnippet(source: string): boolean {
    this.showNotice("");
    const result = insertMarkdownSnippet(this.view, source, this.visual);
    if (result === "inserted") { this.showNotice("Snippet inserted."); return true; }
    if (result === "empty") { this.showNotice("This snippet is empty."); }
    else if (result === "code") { this.showNotice("Choose a position outside code, or switch to Markdown to insert literal source."); }
    else if (result === "limit") { this.showNotice("This document is limited to 2 MiB. The snippet was not inserted."); }
    else if (this.element<HTMLElement>(".notice").hidden) { this.showNotice("Choose an editable text position for the snippet."); }
    return false;
  }

  /** Bind the native plain-text clipboard without exposing it to the browser preview. */
  configureCodeCopy(command: (code: string) => Promise<void>): void {
    this.copyCode = (code) => {
      void command(code).then(() => this.showNotice("Code copied.")).catch((error: unknown) =>
        this.showNotice(error instanceof Error ? error.message : "Could not copy code"));
    };
    this.view.dispatch({ effects: this.codeCopy.reconfigure(visualCodeCopy.of(this.copyCode)) });
  }

  private refreshImages(): void {
    // A new function identity also refreshes previews after Save As changes the
    // native document path without changing Markdown bytes.
    this.view.dispatch({ effects: this.imageResolution.reconfigure(this.resolveImage ? visualImageResolver.of(path => this.resolveImage!(path)) : []) });
  }

  /** Insert one chooser-backed relative reference as a single undoable edit. */
  insertImage(path: string): void {
    const selection = this.view.state.selection.main;
    const selected = this.view.state.doc.sliceString(selection.from, selection.to);
    const fallback = path.split("/").pop()?.replace(/\.[^.]+$/, "") ?? "image";
    const label = (selected || fallback).replace(/[\[\]\\\r\n]/g, " ").trim() || "image";
    this.view.dispatch({ changes: { from: selection.from, to: selection.to, insert: `![${label}](${path})` }, annotations: isolateHistory.of("full"), userEvent: "input" });
    this.view.focus();
  }

  /** Lock user edits and controls while a modal file operation is awaiting acknowledgement. */
  setFileBusy(busy: boolean): void {
    if (busy) { this.about.close(); this.headerMenus.close(); this.closeTableEditor(); this.closeInsertMenu(); this.closeLinkEditor(); this.closeCodeEditor(); this.closePasteEditor(); this.closeSearch(); }
    this.busy = busy;
    this.view.dispatch({ effects: this.editing.reconfigure(this.editingExtensions()) });
    for (const control of this.root.querySelectorAll<HTMLButtonElement | HTMLSelectElement>("button, select")) {
      control.disabled = busy;
    }
    this.sidebar.setBusy(busy);
    this.updateFormatting();
    this.updateNavigation();
  }

  /** Suppress the browser unload prompt only after the native close flow is approved. */
  allowNativeClose(approved: boolean): void {
    this.nativeCloseApproved = approved;
  }

  /** Label a document using text nodes only, preserving untrusted filenames literally. */
  private refreshFilename(): void {
    for (const label of this.root.querySelectorAll<HTMLElement>("[data-filename]")) { label.textContent = this.filename; }
  }

  /** Build the current editability constraint for new documents and asynchronous operations. */
  private editingExtensions() {
    // Leave normal editability to existing editor extensions; an explicit false would
    // override a separate read-only constraint because CodeMirror uses facet precedence.
    return this.busy ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [];
  }

  /** Switch presentation without changing document, selection, or undo state. */
  setMode(visual: boolean, focus = true): void {
    this.headerMenus.close();
    this.closeTableEditor();
    this.closeInsertMenu();
    this.closeLinkEditor();
    this.closePasteEditor();
    this.visual = visual;
    this.view.dispatch({ effects: this.mode.reconfigure(this.modeExtensions()) });
    for (const button of this.root.querySelectorAll<HTMLButtonElement>("[data-mode]")) {
      button.setAttribute("aria-pressed", String((button.dataset.mode === "visual") === visual));
    }
    this.element<HTMLElement>("[data-mode-label]").textContent = visual ? "Visual Markdown" : "Markdown source";
    this.refreshSearchMatches();
    // Rebuild the DOM selection through CodeMirror before native focus can reset it.
    // Chromium otherwise focuses a newly decorated contenteditable at its first position.
    if (focus) { this.view.focus(); }
  }

  /** Release editor observers and listeners when the workspace is unmounted. */
  destroy(): void {
    this.about.destroy();
    this.headerMenus.destroy();
    this.sidebar.destroy();
    this.navigationObserver.disconnect();
    this.documentPane.removeEventListener("scroll", this.updateNavigation);
    window.removeEventListener("resize", this.updateNavigation);
    this.root.removeEventListener("click", this.onClick);
    this.root.removeEventListener("keydown", this.onTableCellKeydown);
    this.element<HTMLElement>(".insert-control").removeEventListener("keydown", this.onInsertKeydown);
    document.removeEventListener("click", this.onDocumentClick);
    this.element<HTMLTextAreaElement>("[data-table-content]").removeEventListener("input", this.onTableInput);
    this.element<HTMLTextAreaElement>("[data-table-content]").removeEventListener("select", this.onTableSelection);
    this.element<HTMLFormElement>(".table-popover").removeEventListener("submit", this.onTableSubmit);
    this.element<HTMLFormElement>(".table-popover").removeEventListener("keydown", this.onTableKeydown);
    this.element<HTMLFormElement>(".link-popover").removeEventListener("submit", this.onLinkSubmit);
    this.element<HTMLFormElement>(".link-popover").removeEventListener("keydown", this.onLinkKeydown);
    this.element<HTMLFormElement>(".code-popover").removeEventListener("submit", this.onCodeSubmit);
    this.element<HTMLFormElement>(".code-popover").removeEventListener("keydown", this.onCodeKeydown);
    this.element<HTMLElement>(".paste-popover").removeEventListener("keydown", this.onPasteKeydown);
    this.element<HTMLFormElement>(".search-panel").removeEventListener("submit", this.onSearchSubmit);
    this.element<HTMLFormElement>(".search-panel").removeEventListener("keydown", this.onSearchKeydown);
    this.element<HTMLInputElement>("[data-search-query]").removeEventListener("input", this.onSearchInput);
    this.element<HTMLInputElement>("[data-search-case]").removeEventListener("change", this.onSearchInput);
    this.input.removeEventListener("change", this.onFileChange);
    this.element<HTMLSelectElement>("select").removeEventListener("change", this.onHeadingChange);
    window.removeEventListener("beforeunload", this.onBeforeUnload);
    for (const cleanup of this.cleanups) { cleanup(); }
    this.view.destroy();
    this.root.replaceChildren();
  }

  /** Select a required trusted UI element, surfacing a broken shell immediately. */
  private element<T extends Element>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) {
      throw new Error(`Missing workspace control: ${selector}`);
    }
    return element;
  }

  /** Compose a fresh file state, clearing history only when opening another document. */
  private createState(source: string) {
    const state = documentState(source, [
      EditorView.lineWrapping,
      EditorState.transactionFilter.of((transaction) => {
        if (!transaction.docChanged || fitsMarkdownByteLimit(transaction.state.field(rawSource))) { return transaction; }
        this.showNotice("This document is limited to 2 MiB. The last edit was not inserted.");
        return [];
      }),
      this.editing.of(this.editingExtensions()),
      this.imageResolution.of(this.resolveImage ? visualImageResolver.of(this.resolveImage) : []),
      this.codeCopy.of(this.copyCode ? visualCodeCopy.of(this.copyCode) : []),
      drawSelection(),
      this.mode.of(this.modeExtensions()),
      keymap.of([
        { key: "Mod-b", run: (view) => view.state.readOnly || selectionTouchesCode(view.state) || formatInline(view, "**") },
        { key: "Mod-i", run: (view) => view.state.readOnly || selectionTouchesCode(view.state) || formatInline(view, "*") },
        { key: "Mod-k", run: () => { this.openLinkEditor(); return true; } },
        { key: "Mod-f", run: () => { this.openSearch(); return true; } },
        { key: "Mod-Alt-f", run: () => { this.openSearch(true); return true; } },
        { key: "Mod-g", run: () => { this.navigateSearch(1); return true; } },
        { key: "Mod-Shift-g", run: () => { this.navigateSearch(-1); return true; } },
        // Keep keyboard formatting on the same commands as the toolbar. In a
        // native WebView these shortcuts do not compete with browser tabs.
        ...Array.from({ length: 7 }, (_, level) => ({
          key: `Mod-${level}`,
          run: (view: EditorView) => this.runBlockShortcut(view, () => setHeading(view, level)),
        })),
        { key: "Mod-Shift-b", run: (view) => this.runBlockShortcut(view, () => toggleQuote(view)) },
        { key: "Mod-Shift-u", run: (view) => this.runBlockShortcut(view, () => toggleList(view)) },
        { key: "Mod-Shift-o", run: (view) => this.runBlockShortcut(view, () => toggleList(view, true)) },
        { key: "Mod-Shift-t", run: (view) => this.runBlockShortcut(view, () => toggleTaskList(view)) },
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.updateListener.of(this.onUpdate),
    ]);
    let firstVisible = 0;
    if (this.visual) {
      // A new document opens after an invisible heading prefix, not inside it.
      state.field(visualFormatting).hidden.between(0, state.doc.length, (from, to) => {
        if (from === 0) { firstVisible = to; }
      });
    }
    return firstVisible ? state.update({ selection: { anchor: firstVisible } }).state : state;
  }

  /** Consume a formatting shortcut while edits are locked or code is literal. */
  private runBlockShortcut(view: EditorView, action: () => void): boolean {
    if (!view.state.readOnly && !selectionTouchesCode(view.state)) { action(); }
    return true;
  }

  /** Keep accessibility labels in sync with the currently selected editing mode. */
  private modeExtensions() {
    return [
      EditorView.contentAttributes.of({ "aria-label": this.visual ? "Document" : "Markdown source" }),
      this.visual ? [visualFormatting, visualDragFormatting(), visualInput(this.openPasteEditor)] : [preserveTaskOnDelete, sourceListInput()],
    ];
  }

  /** Update dirty feedback after actual editing, without treating export as a saved original. */
  private readonly onUpdate = (update: ViewUpdate): void => {
    if (update.transactions.some(transaction => transaction.effects.some(effect => effect.is(tableEditBlocked)))) {
      this.showNotice("To delete or replace a table, switch to Markdown mode. Select a cell to edit its contents. No changes were made.");
    }
    if (update.docChanged) {
      this.searchFeedback = "";
      if (this.linkDraft) { this.closeLinkEditor(); }
      if (this.pasteDraft) { this.closePasteEditor(); }
      this.updateStatus();
      this.refreshSearchMatches();
    }
    if (update.docChanged || update.selectionSet || update.transactions.length) {
      this.sidebar?.refresh();
      this.updateFormatting();
    }
  };

  /** Offer long-distance jumps without cluttering a page with only slight overflow. */
  private readonly updateNavigation = (): void => {
    const pane = this.documentPane;
    const scrollable = pane.scrollHeight - pane.clientHeight > 120;
    this.element<HTMLElement>(".document-jump").hidden = !scrollable;
    this.element<HTMLButtonElement>('[data-action="jump-top"]').disabled = this.busy || !scrollable || pane.scrollTop <= 1;
    this.element<HTMLButtonElement>('[data-action="jump-end"]').disabled = this.busy || !scrollable || pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1;
  };

  /** Route delegated button actions without interpolating document content into HTML. */
  private readonly onClick = (event: MouseEvent): void => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    if (!button || !this.root.contains(button)) {
      return;
    }
    if (button.dataset.mode) {
      this.setMode(button.dataset.mode === "visual");
      return;
    }
    const action = button.dataset.action;
    if (action === "insert-menu") {
      this.toggleInsertMenu();
      return;
    }
    // A command uses the editor's preserved selection, then closes the menu.
    this.closeInsertMenu();
    if (action === "jump-top" || action === "jump-end") {
      // A scroll-only jump leaves the old editor selection anchored elsewhere.
      // Move its caret with the viewport so the next click cannot extend that
      // stale range across the document.
      this.view.dispatch({ selection: { anchor: action === "jump-top" ? 0 : this.view.state.doc.length } });
      this.view.focus();
      this.documentPane.scrollTop = action === "jump-top" ? 0 : this.documentPane.scrollHeight;
      this.updateNavigation();
      return;
    }
    if (this.fileCommand && (action === "new" || action === "new-from-template" || action === "open" || action === "save" || action === "save-as" || action === "copy-formatted" || action === "export-html" || action === "export-pdf")) {
      this.fileCommand(action);
      return;
    }
    switch (action) {
      case "open": this.input.click(); break;
      case "download":
        try {
          this.ports.download(this.filename, this.source);
          this.showNotice("");
        } catch (error) {
          this.showNotice(error instanceof Error ? error.message : "Download failed");
        }
        break;
      case "cell-bold": this.formatCell("**"); break;
      case "cell-italic": this.formatCell("*"); break;
      case "cell-link": this.openCellLink(); break;
      case "cell-link-apply": this.applyCellLink(); break;
      case "cell-link-cancel": this.closeCellLink(); break;
      case "cell-undo": this.cellHistory(false); break;
      case "cell-redo": this.cellHistory(true); break;
      case "table-cell": this.openTableEditor(button); break;
      case "table-cancel": this.closeTableEditor(true); break;
      case "bold": formatInline(this.view, "**"); break;
      case "italic": formatInline(this.view, "*"); break;
      case "strikethrough": formatInline(this.view, "~~"); break;
      case "bullet": toggleList(this.view); break;
      case "ordered": toggleList(this.view, true); break;
      case "task": toggleTaskList(this.view); break;
      case "indent": indentListItem(this.view, true); break;
      case "outdent": indentListItem(this.view, false); break;
      case "quote": toggleQuote(this.view); break;
      case "link": this.openLinkEditor(); break;
      case "link-cancel": this.closeLinkEditor(true); break;
      case "code-block": this.openCodeEditor(); break;
      case "image": this.imageCommand?.(); break;
      case "snippet": this.snippetCommand?.(); break;
      case "horizontal-rule": insertHorizontalRule(this.view); break;
      case "hard-break": insertHardLineBreak(this.view); break;
      case "find": this.openSearch(); break;
      case "search-close": this.closeSearch(true); break;
      case "search-next": this.navigateSearch(1); break;
      case "search-prev": this.navigateSearch(-1); break;
      case "search-replace": this.replaceSearchMatch(false); break;
      case "search-replace-all": this.replaceSearchMatch(true); break;
      case "code-cancel": this.closeCodeEditor(true); break;
      case "paste-code-cancel": this.closePasteEditor(true); break;
      case "paste-code-confirm": this.applyPasteAsCode(); break;
      case "dismiss-notice": this.showNotice(""); this.view.focus(); break;
      case "undo": undo(this.view); this.view.focus(); break;
      case "redo": redo(this.view); this.view.focus(); break;
    }
  };

  /** Expose one menu state to mouse, keyboard and assistive technology. */
  private toggleInsertMenu(): void {
    if (this.busy) { return; }
    this.headerMenus.close();
    const menu = this.element<HTMLElement>("#insert-menu");
    menu.hidden = !menu.hidden;
    this.element<HTMLButtonElement>('[data-action="insert-menu"]').setAttribute("aria-expanded", String(!menu.hidden));
    if (!menu.hidden) { menu.querySelector<HTMLButtonElement>('button:not(:disabled):not([hidden])')?.focus(); }
  }

  private closeInsertMenu(restoreFocus = false): void {
    this.element<HTMLElement>("#insert-menu").hidden = true;
    const trigger = this.element<HTMLButtonElement>('[data-action="insert-menu"]');
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) { trigger.focus(); }
  }

  /** Arrow keys skip hidden native-only and disabled commands; Escape leaves source unchanged. */
  private readonly onInsertKeydown = (event: KeyboardEvent): void => {
    const menu = this.element<HTMLElement>("#insert-menu");
    const trigger = this.element<HTMLButtonElement>('[data-action="insert-menu"]');
    if (menu.hidden) {
      if (event.target === trigger && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        this.toggleInsertMenu();
        if (event.key === "ArrowUp") {
          const items = menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled):not([hidden])');
          items[items.length - 1]?.focus();
        }
      }
      return;
    }
    if (event.key === "Escape") { event.preventDefault(); this.closeInsertMenu(true); return; }
    if (event.key === "Tab") {
      event.preventDefault();
      this.closeInsertMenu();
      (event.shiftKey ? trigger : this.element<HTMLButtonElement>('[data-action="find"]')).focus();
      return;
    }
    const items = [...menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled):not([hidden])')];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = index;
    if (event.key === "ArrowDown") { next = (index + 1) % items.length; }
    else if (event.key === "ArrowUp") { next = (index + items.length - 1) % items.length; }
    else if (event.key === "Home") { next = 0; }
    else if (event.key === "End") { next = items.length - 1; }
    else { return; }
    event.preventDefault();
    items[next]?.focus();
  };

  /** Dismiss a menu when the user clicks elsewhere in the app or window. */
  private readonly onDocumentClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Node) || !this.element<HTMLElement>(".insert-control").contains(event.target)) {
      this.closeInsertMenu();
    }
  };

  /** Read only the explicitly selected local file. */
  private readonly onFileChange = (): void => {
    const file = this.input.files?.[0];
    if (file) {
      void this.open(file);
    }
  };

  /** Apply the selected heading level to the active line. */
  private readonly onHeadingChange = (event: Event): void => {
    setHeading(this.view, Number((event.target as HTMLSelectElement).value));
    this.updateFormatting();
  };

  /** Keep the search panel independent of the editor's source and history. */
  private openSearch(replacement = false): void {
    if (this.busy) { return; }
    this.searchFeedback = "";
    const panel = this.element<HTMLFormElement>(".search-panel");
    const query = this.element<HTMLInputElement>("[data-search-query]");
    if (panel.hidden) {
      const selection = this.view.state.selection.main;
      const selected = this.view.state.doc.sliceString(selection.from, selection.to);
      if (selected && selected.length <= 100 && !selected.includes("\n")) { query.value = selected; }
    }
    panel.hidden = false;
    this.refreshSearchMatches();
    if (this.searchMatches.length) { this.showSearchMatch(firstMatchAtOrAfter(this.searchMatches, this.view.state.selection.main.from)); }
    const field = replacement ? this.element<HTMLInputElement>("[data-search-replacement]") : query;
    field.focus();
    field.select();
  }

  /** Closing does not edit the document or clear a useful previous query. */
  private closeSearch(restoreFocus = false): void {
    this.element<HTMLFormElement>(".search-panel").hidden = true;
    this.searchMatches = [];
    this.searchIndex = -1;
    this.searchFeedback = "";
    if (restoreFocus) { this.view.focus(); }
  }

  /** Recount after edits while retaining the selected match when possible. */
  private refreshSearchMatches(): void {
    if (this.element<HTMLFormElement>(".search-panel").hidden) { return; }
    const query = this.element<HTMLInputElement>("[data-search-query]").value;
    const matchCase = this.element<HTMLInputElement>("[data-search-case]").checked;
    this.searchMatches = this.visual ? findVisibleMatches(this.view.state, query, matchCase)
      : findMatches(this.view.state.doc.toString(), query, matchCase);
    const selection = this.view.state.selection.main;
    const selectedIndex = this.searchMatches.findIndex((match) => match.from === selection.from && match.to === selection.to);
    this.searchIndex = selectedIndex >= 0 ? selectedIndex : firstMatchAtOrAfter(this.searchMatches, selection.from);
    this.updateSearchStatus();
  }

  /** Identify results inside the read-only Visual table preview. */
  private matchInsideTable(match: SearchMatch): boolean {
    let inside = false;
    syntaxTree(this.view.state).iterate({
      from: match.from,
      to: match.to,
      enter(node) {
        if (node.name === "Table" && node.from <= match.from && node.to >= match.to) { inside = true; return false; }
      },
    });
    return inside;
  }

  /** Select a concrete source span without changing modes during navigation. */
  private showSearchMatch(index: number): void {
    const match = this.searchMatches[index];
    if (!match) { this.updateSearchStatus(); return; }
    this.searchIndex = index;
    this.view.dispatch({ selection: { anchor: match.from, head: match.to }, scrollIntoView: true });
    this.updateSearchStatus();
  }

  /** Wrap navigation in either direction, including from a new query. */
  private navigateSearch(direction: 1 | -1): void {
    if (this.element<HTMLFormElement>(".search-panel").hidden) { this.openSearch(); return; }
    if (!this.searchMatches.length) { return; }
    this.searchFeedback = "";
    const index = this.searchIndex < 0 ? firstMatchAtOrAfter(this.searchMatches, this.view.state.selection.main.from)
      : (this.searchIndex + direction + this.searchMatches.length) % this.searchMatches.length;
    this.showSearchMatch(index);
  }

  /** Replace through source mode so Visual guards never rewrite hidden Markdown. */
  private replaceSearchMatch(all: boolean): void {
    if (this.busy || this.element<HTMLFormElement>(".search-panel").hidden || !this.searchMatches.length) { return; }
    const selected = this.searchMatches[this.searchIndex];
    if (!selected) { return; }
    const replacement = this.element<HTMLInputElement>("[data-search-replacement]").value;
    const matches = all ? this.searchMatches : [selected];
    const wasVisual = this.visual;
    if (wasVisual) { this.setMode(false, false); }
    this.view.dispatch({
      changes: matches.map((match) => ({ from: match.from, to: match.to, insert: replacement })),
      annotations: isolateHistory.of("full"),
      userEvent: all ? "input.replace.all" : "input.replace",
    });
    if (wasVisual) { this.setMode(true, false); }
    this.searchFeedback = `Replaced ${matches.length}`;
    const nextOffset = all ? 0 : selected.from + replacement.length;
    if (this.searchMatches.length) { this.showSearchMatch(firstMatchAtOrAfter(this.searchMatches, nextOffset)); }
    else { this.updateSearchStatus(); }
  }

  /** Keep navigation and replacement controls tied to the actual match count. */
  private updateSearchStatus(): void {
    const query = this.element<HTMLInputElement>("[data-search-query]").value;
    const count = this.searchMatches.length;
    const current = this.searchMatches[this.searchIndex];
    const position = !query ? "Enter text to search"
      : !count ? "No matches" : `${this.searchIndex + 1} of ${count}${this.visual && current && this.matchInsideTable(current) ? " · Table preview" : ""}`;
    this.element<HTMLOutputElement>("[data-search-status]").textContent = this.searchFeedback ? `${this.searchFeedback} · ${position}` : position;
    for (const action of ["search-prev", "search-next", "search-replace", "search-replace-all"]) {
      this.element<HTMLButtonElement>(`[data-action="${action}"]`).disabled = this.busy || count === 0;
    }
  }

  private readonly onSearchInput = (): void => {
    this.searchFeedback = "";
    this.refreshSearchMatches();
    if (this.searchMatches.length) { this.showSearchMatch(this.searchIndex); }
  };

  private readonly onSearchSubmit = (event: SubmitEvent): void => { event.preventDefault(); };

  /** Enter advances a query or applies one replacement; Escape returns to writing. */
  private readonly onSearchKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") { event.preventDefault(); this.closeSearch(true); }
    else if (event.key === "Enter") {
      event.preventDefault();
      if (event.target === this.element<HTMLInputElement>("[data-search-replacement]")) { this.replaceSearchMatch(false); }
      else { this.navigateSearch(event.shiftKey ? -1 : 1); }
    }
  };

  /** Keep document Undo/Redo and Escape available when an atomic table button owns focus. */
  private readonly onTableCellKeydown = (event: KeyboardEvent): void => {
    if (!(event.target instanceof HTMLButtonElement) || !event.target.classList.contains("fm-table-cell") || event.isComposing || this.busy) { return; }
    const key = event.key.toLowerCase();
    if (event.key === "Escape") { event.preventDefault(); this.view.focus(); }
    else if ((event.metaKey || event.ctrlKey) && !event.altKey && (key === "z" || key === "y")) {
      event.preventDefault();
      if (key === "y" || event.shiftKey) { redo(this.view); } else { undo(this.view); }
      this.view.focus();
    }
  };

  /** Snapshot a single source cell while an explicit form takes keyboard focus. */
  private openTableEditor(trigger: HTMLButtonElement): void {
    if (this.busy || !this.visual || this.view.state.readOnly) { return; }
    const target = { tableFrom: Number(trigger.dataset.tableFrom), row: Number(trigger.dataset.tableRow), column: Number(trigger.dataset.tableColumn) };
    const table = editableTable(this.view.state, target.tableFrom);
    const cell = table?.rows[target.row]?.[target.column];
    if (!cell || !table) { return; }
    this.closeInsertMenu();
    this.closeLinkEditor();
    this.closeCodeEditor();
    this.closePasteEditor();
    this.tableDraft = { target, source: this.view.state.doc, trigger, cell: new CellDraft(this.view.state.doc.sliceString(cell.from, cell.to)) };
    this.closeCellLink();
    this.element<HTMLElement>("[data-table-title]").textContent = `Table row ${target.row + 1}, column ${target.column + 1}`;
    this.element<HTMLTextAreaElement>("[data-table-content]").value = this.view.state.doc.sliceString(cell.from, cell.to);
    this.element<HTMLSelectElement>("[data-table-alignment]").value = table.alignment[target.column] ?? "";
    this.element<HTMLElement>("[data-table-error]").hidden = true;
    this.element<HTMLFormElement>(".table-popover").hidden = false;
    this.renderCellDraft();
    this.element<HTMLTextAreaElement>("[data-table-content]").focus();
  }

  /** Preserve textarea selection before any formatting control takes focus. */
  private syncCellDraft(): CellDraft | undefined {
    const cell = this.tableDraft?.cell;
    const field = this.element<HTMLTextAreaElement>("[data-table-content]");
    cell?.sync(field.value, field.selectionStart, field.selectionEnd);
    return cell;
  }

  /** Show a safe preview and draft history state, keeping the real document unchanged. */
  private renderCellDraft(focus = false): void {
    const cell = this.tableDraft?.cell;
    if (!cell) { return; }
    const field = this.element<HTMLTextAreaElement>("[data-table-content]");
    if (field.value !== cell.value) { field.value = cell.value; }
    const selection = cell.state.selection.main;
    if (field.selectionStart !== selection.from || field.selectionEnd !== selection.to) { field.setSelectionRange(selection.from, selection.to); }
    const preview = this.element<HTMLElement>(".table-cell-preview");
    preview.replaceChildren(tableCellPreview(cell.value));
    preview.dataset.empty = String(!cell.value.trim());
    const formatting = activeFormatting(cell.state);
    this.element<HTMLButtonElement>('[data-action="cell-bold"]').setAttribute("aria-pressed", String(formatting.bold));
    this.element<HTMLButtonElement>('[data-action="cell-italic"]').setAttribute("aria-pressed", String(formatting.italic));
    this.element<HTMLButtonElement>('[data-action="cell-undo"]').disabled = !cell.canUndo;
    this.element<HTMLButtonElement>('[data-action="cell-redo"]').disabled = !cell.canRedo;
    if (focus) { field.focus(); }
  }

  /** Keep typed text and its draft-only Undo state current before rendering its preview. */
  private readonly onTableInput = (): void => {
    this.syncCellDraft(); this.closeCellLink(false); this.renderCellDraft();
  };

  /** Track selection for pressed-state feedback without changing either source buffer. */
  private readonly onTableSelection = (): void => { this.syncCellDraft(); this.renderCellDraft(); };

  /** Apply the existing inline command to the local selection/word, never the main document. */
  private formatCell(marker: "*" | "**"): void {
    const cell = this.syncCellDraft();
    if (!cell) { return; }
    this.closeCellLink(false);
    const feedback = this.element<HTMLElement>("[data-table-error]");
    feedback.hidden = cell.format(marker);
    feedback.textContent = "Select text or place the cursor in a word outside code to format it.";
    this.renderCellDraft(true);
  }

  /** Undo/redo edits within the form while leaving the authoritative document untouched. */
  private cellHistory(forward: boolean): void {
    const cell = this.syncCellDraft();
    if (!cell) { return; }
    this.closeCellLink(false); cell.history(forward); this.renderCellDraft(true);
  }

  /** Snapshot selected text or an existing inline link before its URL fields take focus. */
  private openCellLink(): void {
    const cell = this.syncCellDraft();
    if (!cell) { return; }
    const target = linkTarget(cell.state);
    this.tableLinkDraft = { target, source: cell.value };
    this.element<HTMLInputElement>("[data-cell-link-label]").value = target.label;
    this.element<HTMLInputElement>("[data-cell-link-url]").value = target.url;
    this.element<HTMLElement>(".cell-link-fields").hidden = false;
    this.element<HTMLInputElement>(target.url ? "[data-cell-link-url]" : "[data-cell-link-label]").focus();
  }

  /** Validate and serialize a link locally; only Apply cell can alter the document. */
  private applyCellLink(): void {
    const cell = this.tableDraft?.cell;
    const link = this.tableLinkDraft;
    if (!cell || !link) { return; }
    const feedback = this.element<HTMLElement>("[data-table-error]");
    try {
      if (cell.value !== link.source) { throw new Error("The cell changed; select its link again."); }
      cell.link(link.target, this.element<HTMLInputElement>("[data-cell-link-label]").value, this.element<HTMLInputElement>("[data-cell-link-url]").value);
      feedback.hidden = true;
      this.closeCellLink(false); this.renderCellDraft(true);
    } catch (error) {
      feedback.textContent = error instanceof Error ? error.message : "Could not edit this link.";
      feedback.hidden = false;
      this.element<HTMLInputElement>("[data-cell-link-url]").focus();
    }
  }

  /** Cancel only the pending link fields, retaining the cell text and document unchanged. */
  private closeCellLink(focus = true): void {
    this.tableLinkDraft = undefined;
    this.element<HTMLElement>(".cell-link-fields").hidden = true;
    if (focus) { this.renderCellDraft(true); }
  }

  /** Commit only the document snapshot that opened the cell form, as one Undo step. */
  private readonly onTableSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    const draft = this.tableDraft;
    if (!draft || this.busy) { return; }
    if (this.view.state.doc !== draft.source) {
      this.closeTableEditor(true);
      this.showNotice("The document changed; select the table cell again.");
      return;
    }
    if (this.tableLinkDraft) { this.applyCellLink(); if (this.tableLinkDraft) { return; } }
    try {
      const value = this.syncCellDraft()!.value;
      const alignment = this.element<HTMLSelectElement>("[data-table-alignment]").value as TableAlignment;
      applyTableCell(this.view, draft.target, value, alignment);
      this.headerMenus.close();
    this.closeTableEditor();
      // Changes may recreate the widget; find its current button rather than focusing detached DOM.
      this.root.querySelector<HTMLButtonElement>(`[data-table-from="${draft.target.tableFrom}"][data-table-row="${draft.target.row}"][data-table-column="${draft.target.column}"]`)?.focus();
    } catch (error) {
      const feedback = this.element<HTMLElement>("[data-table-error]");
      feedback.textContent = error instanceof Error ? error.message : "Could not edit this table cell.";
      feedback.hidden = false;
      this.element<HTMLTextAreaElement>("[data-table-content]").focus();
    }
  };

  /** Escape cancels; Enter in the content field applies unless an IME composition is active. */
  private readonly onTableKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (this.tableLinkDraft) { this.closeCellLink(); } else { this.closeTableEditor(true); }
    }
    else if (!event.isComposing && (event.metaKey || event.ctrlKey) && !event.altKey && event.target === this.element<HTMLTextAreaElement>("[data-table-content]")) {
      const key = event.key.toLowerCase();
      if (key === "b" || key === "i" || key === "k") {
        event.preventDefault();
        if (key === "k") { this.openCellLink(); } else { this.formatCell(key === "b" ? "**" : "*"); }
      } else if (key === "z" || key === "y") { event.preventDefault(); this.cellHistory(key === "y" || event.shiftKey); }
    }
    else if (event.key === "Enter" && !event.isComposing && event.target instanceof HTMLInputElement && this.element<HTMLElement>(".cell-link-fields").contains(event.target)) { event.preventDefault(); this.applyCellLink(); }
    else if (event.key === "Enter" && !event.isComposing && event.target === this.element<HTMLTextAreaElement>("[data-table-content]")) {
      event.preventDefault(); this.element<HTMLFormElement>(".table-popover").requestSubmit();
    }
  };

  /** Discard the draft without modifying source; cancel returns focus to its original cell. */
  private closeTableEditor(restoreFocus = false): void {
    const trigger = this.tableDraft?.trigger;
    this.closeCellLink(false);
    this.tableDraft = undefined;
    this.element<HTMLFormElement>(".table-popover").hidden = true;
    if (restoreFocus) { if (trigger?.isConnected) { trigger.focus(); } else { this.view.focus(); } }
  }

  /** Keep the CodeMirror selection while the accessible link form takes focus. */
  private openLinkEditor(): void {
    if (this.busy) { return; }
    if (selectionTouchesCode(this.view.state)) {
      this.showNotice("Leave the code block before adding a link");
      return;
    }
    const target = linkTarget(this.view.state);
    if (target.reference && (this.visual || !target.referenceUse)) {
      this.showNotice(this.visual ? "Switch to Markdown to edit reference links" :
        target.referenceDefinition ? "Select a reference link to edit its text and shared destination" : "This reference has no editable definition");
      return;
    }
    this.linkDraft = { target, source: this.view.state.doc.toString() };
    this.element<HTMLInputElement>("[data-link-label]").value = target.label;
    this.element<HTMLInputElement>("[data-link-url]").value = target.url;
    this.element<HTMLFormElement>(".link-popover").hidden = false;
    (target.url ? this.element<HTMLInputElement>("[data-link-url]") : this.element<HTMLInputElement>("[data-link-label]")).focus();
  }

  /** Apply a link only to the source snapshot that opened the form. */
  private readonly onLinkSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    const draft = this.linkDraft;
    if (!draft) { return; }
    if (this.view.state.doc.toString() !== draft.source) {
      this.showNotice("The document changed; select the link again");
      this.closeLinkEditor();
      return;
    }
    try {
      let label = this.element<HTMLInputElement>("[data-link-label]").value;
      const url = this.element<HTMLInputElement>("[data-link-url]").value;
      if (draft.target.autolink && label.trim() === draft.target.label && url.trim() !== draft.target.url) {
        label = url;
      }
      if (draft.target.reference) { applyReferenceLink(this.view, draft.target, label, url); }
      else { applyLink(this.view, draft.target, label, url); }
      this.showNotice("");
      this.closeLinkEditor();
    } catch (error) {
      this.showNotice(error instanceof Error ? error.message : "Could not insert link");
      this.element<HTMLInputElement>("[data-link-url]").focus();
    }
  };

  /** Escape closes the link form without changing the document or history. */
  private readonly onLinkKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") { event.preventDefault(); this.closeLinkEditor(true); }
  };

  /** Hide temporary fields and optionally restore the editor focus. */
  private closeLinkEditor(restoreFocus = false): void {
    this.linkDraft = undefined;
    this.element<HTMLFormElement>(".link-popover").hidden = true;
    if (restoreFocus) { this.view.focus(); }
  }

  /** Capture a complete source range before the language field takes focus. */
  private openCodeEditor(): void {
    if (this.busy) { return; }
    this.closeLinkEditor();
    const target = codeBlockTarget(this.view.state);
    this.codeDraft = { target, source: this.view.state.doc.toString() };
    this.element<HTMLInputElement>("[data-code-language]").value = target.language;
    this.element<HTMLFormElement>(".code-popover").hidden = false;
    this.element<HTMLInputElement>("[data-code-language]").focus();
  }

  /** Apply the edit only to the snapshot for which the user opened the dialog. */
  private readonly onCodeSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    const draft = this.codeDraft;
    if (!draft) { return; }
    if (this.view.state.doc.toString() !== draft.source) {
      this.showNotice("The document changed; select the code block again");
      this.closeCodeEditor();
      return;
    }
    if (this.visual && codeBlockHasFormatting(this.view.state, draft.target)) {
      this.showNotice("This text has formatting. Remove it first, or switch to Markdown to wrap the source literally as code.");
      this.closeCodeEditor(true);
      return;
    }
    try {
      applyCodeBlock(this.view, draft.target, this.element<HTMLInputElement>("[data-code-language]").value);
      this.showNotice("");
      this.closeCodeEditor();
    } catch (error) {
      this.showNotice(error instanceof Error ? error.message : "Could not insert code block");
      this.element<HTMLInputElement>("[data-code-language]").focus();
    }
  };

  /** Escape closes the code form without editing the document. */
  private readonly onCodeKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") { event.preventDefault(); this.closeCodeEditor(true); }
  };

  /** Release the source snapshot and optionally restore editor focus. */
  private closeCodeEditor(restoreFocus = false): void {
    this.codeDraft = undefined;
    this.element<HTMLFormElement>(".code-popover").hidden = true;
    if (restoreFocus) { this.view.focus(); }
  }

  /** Hold clipboard text outside the document until the user accepts literal code. */
  private readonly openPasteEditor = (view: EditorView, text: string): void => {
    if (this.busy || !text) { return; }
    const { from, to } = view.state.selection.main;
    this.pasteDraft = { text: normalizeSource(text), from, to, source: view.state.doc.toString() };
    this.element<HTMLElement>(".paste-popover").hidden = false;
    this.element<HTMLButtonElement>('[data-action="paste-code-confirm"]').focus();
  };

  /** Apply only the clipboard snapshot that opened the confirmation. */
  private applyPasteAsCode(): void {
    const draft = this.pasteDraft;
    if (!draft) { return; }
    if (this.view.state.doc.toString() !== draft.source) {
      this.closePasteEditor(true);
      this.showNotice("The document changed; paste again");
      return;
    }
    this.closePasteEditor();
    this.view.dispatch({
      changes: { from: draft.from, to: draft.to, insert: draft.text },
      selection: { anchor: draft.from + draft.text.length },
      userEvent: "input.paste",
    });
    this.view.focus();
  }

  /** Canceling a paste never changes the source or undo history. */
  private closePasteEditor(restoreFocus = false): void {
    this.pasteDraft = undefined;
    this.element<HTMLElement>(".paste-popover").hidden = true;
    if (restoreFocus) { this.view.focus(); }
  }

  /** Escape is a keyboard equivalent of Cancel in the paste confirmation. */
  private readonly onPasteKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") { event.preventDefault(); this.closePasteEditor(true); }
  };

  /** Preserve the browser's standard unsaved-change prompt before leaving. */
  private readonly onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (this.dirty && !this.nativeCloseApproved) {
      event.preventDefault();
      event.returnValue = "";
    }
  };

  /** Reflect current buffer state in the status bar and window title. */
  private updateStatus(): void {
    this.refreshStatusText();
    this.element<HTMLElement>("[data-word-count]").textContent = `${countWords(this.view.state)} words`;
    document.title = `${this.dirty ? "● " : ""}${this.filename} · Foldmark`;
    this.stateChanged?.();
  }

  /** Render draft durability without scheduling another write through the change callback. */
  private refreshStatusText(): void {
    const suffix = this.recoveryStatus === "saved" ? " · Recovery draft saved" : this.recoveryStatus === "pending" ? " · Draft pending" : this.recoveryStatus === "error" ? " · Draft save failed" : "";
    this.element<HTMLElement>("[data-status]").textContent = this.dirty ? `Unsaved changes${suffix}` : "No edits";
  }

  /** Reflect the current syntax context without stealing editor focus or adding history. */
  private updateFormatting(): void {
    const format = activeFormatting(this.view.state);
    for (const [action, pressed] of [["bold", format.bold], ["italic", format.italic], ["strikethrough", format.strikethrough], ["bullet", format.list === "bullet" && !format.task], ["ordered", format.list === "ordered" && !format.task], ["task", format.task], ["quote", format.quote], ["link", format.link]] as const) {
      this.element<HTMLButtonElement>(`[data-action="${action}"]`).setAttribute("aria-pressed", String(pressed));
    }
    this.element<HTMLSelectElement>("select").value = String(format.heading);
    // Markdown inside a code block is literal. Keep formatting controls inactive
    // for a caret or selection that intersects code, in either editor mode.
    const inCode = selectionTouchesCode(this.view.state);
    this.element<HTMLButtonElement>('[data-action="snippet"]').disabled = this.busy || (this.visual && inCode);
    for (const action of ["bold", "italic", "strikethrough", "bullet", "ordered", "task", "outdent", "indent", "quote", "link", "image"]) {
      this.element<HTMLButtonElement>(`[data-action="${action}"]`).disabled = this.busy || inCode;
    }
    this.element<HTMLButtonElement>('[data-action="hard-break"]').disabled = this.busy || !this.visual || !canInsertHardLineBreak(this.view.state);
    this.element<HTMLSelectElement>("select").disabled = this.busy || inCode;
    const status = this.element<HTMLElement>("[data-format-label]");
    const label = formattingLabel(format);
    if (status.textContent !== label) { status.textContent = label; }
  }

  /** Expose an actionable error as text, never as imported HTML. */
  showNotice(message: string): void {
    const notice = this.element<HTMLElement>(".notice");
    this.element<HTMLElement>("[data-notice-message]").textContent = message;
    notice.hidden = !message;
  }
}
