// SPDX-License-Identifier: GPL-3.0-only
import { undo, redo } from "@codemirror/commands";
import { formatInline } from "../editor/commands";
import { compactListEnter } from "../editor/block-edit";
import { renderNativeMarkdownHtml, standaloneHtml } from "./native-html";
import { formattedClipboardHtml, formattedClipboardText } from "./formatted-copy";
import { exportMetadata } from "./export-metadata";
import type { Workspace, FileCommand } from "./workspace";

/** Native acknowledgement contains only text and a basename, never a user-supplied path. */
export interface NativeDocument { name: string; source: string; cancelled: boolean; reloaded?: boolean; recovered?: boolean; template?: boolean; imageLinksWarning?: boolean; }
export interface NativeImage { path: string; cancelled: boolean; }
/** Chooser-selected snippet source carries no native document/save identity. */
export interface NativeSnippet { name: string; source: string; cancelled: boolean; imageLinksWarning?: boolean; }
export interface NativeExport { name: string; cancelled: boolean; }
export interface NativeRecent { id: string; name: string; folder: string; path: string; }

/** Chooser-bound document capabilities and readiness exposed by the embedded Go host. */
export interface DesktopBridge {
  /** Start an untitled document after the client obtains discard consent. */
  NewDocument(): Promise<NativeDocument>;
  /** Copy a chooser-selected Markdown template into a new unsaved document. */
  NewFromTemplate(): Promise<NativeDocument>;
  /** Read a chooser-selected Markdown snippet without replacing the current native document. */
  ReadSnippet(): Promise<NativeSnippet>;
  /** Ask a native chooser; cancellation retains the existing document identity. */
  OpenDocument(): Promise<NativeDocument>;
  /** Finder requests stay native until the editor has resolved unsaved changes. */
  ReadyForFileOpen(): Promise<void>;
  HasRequestedDocument(): Promise<boolean>;
  DismissRequestedDocument(): Promise<void>;
  OpenRequestedDocument(): Promise<NativeDocument>;
  /** Recent paths remain native; the UI receives only names and temporary indices. */
  RecentDocuments(): Promise<NativeRecent[]>;
  OpenRecentDocument(id: string): Promise<NativeDocument>;
  /** Save this exact snapshot, choosing a destination for Save As or an untitled buffer. */
  SaveDocument(source: string, saveAs: boolean): Promise<NativeDocument>;
  /** Identify this exact development build for the export provenance footer. */
  BuildIdentifier(): Promise<string>;
  /** Choose a destination and atomically write the generated standalone HTML. */
  ExportHTML(html: string): Promise<NativeExport>;
  /** Render paginated PDF from inert HTML and write only to a native chooser destination. */
  ExportPDF(html: string): Promise<NativeExport>;
  /** Publish both rich HTML and readable plain text to the macOS pasteboard. */
  CopyFormatted(html: string, plain: string): Promise<void>;
  /** Publish only the visible content of one fenced code block as plain text. */
  CopyCode(code: string): Promise<void>;
  /** Copy a chooser-selected raster into the current document's images folder. */
  ImportImage(): Promise<NativeImage>;
  /** Return a verified local raster as an inert data URL, or empty when absent. */
  ResolveImage(relative: string): Promise<string>;
  /** Return Save, Discard or Cancel from the native unsaved-changes dialog. */
  ConfirmUnsaved(action: "new" | "open" | "close"): Promise<"save" | "discard" | "cancel">;
  /** Save an app-private crash draft; never write the selected Markdown original. */
  WriteRecoveryDraft(source: string): Promise<void>;
  /** Remove a draft after an acknowledged save or deliberate discard. */
  ClearRecoveryDraft(): Promise<void>;
  /** Ask about a previous draft and return it only after an explicit Recover choice. */
  OfferRecovery(): Promise<NativeDocument>;
  /** Arm close notifications after the webview listener is installed. */
  CloseReady(): Promise<void>;
  /** Resolve a native close request; only approval from a pending request may quit. */
  ResolveClose(approved: boolean): Promise<void>;
  /** Set plain native title text, including the current dirty indicator. */
  SetDocumentTitle(title: string): Promise<void>;
  /** Detect deliberately launched disposable smoke mode. */
  Smoke(): Promise<boolean>;
  /** Report all required checks; only smoke instances exit on acknowledgement. */
  ReportReady(report: { ok: boolean; checks: string[]; error: string }): Promise<void>;
}

/** Coalesce edits and serialize draft writes so an older snapshot cannot reappear after clearing. */
export class RecoveryDrafts {
  private timer?: ReturnType<typeof setTimeout>;
  private chain: Promise<void> = Promise.resolve();

  /** Bind the one editable document and its native private-draft operations. */
  constructor(private readonly workspace: Workspace, private readonly bridge: DesktopBridge, private readonly protectExistingDraft = false) {}

  /** Schedule the latest dirty snapshot, or clear a draft once the document becomes clean. */
  changed(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined; }
    // A failed startup choice leaves the previous draft unresolved; new edits
    // must never replace the only copy of that earlier session.
    if (this.protectExistingDraft) {
      this.workspace.setRecoveryStatus("error");
      return;
    }
    if (!this.workspace.dirty) {
      this.workspace.setRecoveryStatus(null);
      void this.clear().catch(error => this.workspace.showNotice(String(error)));
      return;
    }
    this.workspace.setRecoveryStatus("pending");
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.flush().catch(error => {
        this.workspace.setRecoveryStatus("error");
        this.workspace.showNotice(String(error));
      });
    }, 500);
  }

  /** Persist the current exact source immediately, useful before a controlled transition. */
  flush(): Promise<void> {
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined; }
    if (this.protectExistingDraft) {
      this.workspace.setRecoveryStatus("error");
      return this.chain;
    }
    if (!this.workspace.dirty) { return this.clear(); }
    const source = this.workspace.source;
    return this.enqueue(async () => {
      await this.bridge.WriteRecoveryDraft(source);
      if (this.workspace.dirty && this.workspace.source === source) { this.workspace.setRecoveryStatus("saved"); }
    });
  }

  /** Cancel delayed writes and remove the draft after all earlier writes have finished. */
  clear(): Promise<void> {
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined; }
    // A rejected draft needs diagnosis; ordinary clean close must not erase it.
    if (this.protectExistingDraft) { return this.chain; }
    return this.enqueue(() => this.bridge.ClearRecoveryDraft());
  }

  /** Stop scheduled work when the editor is unmounted without treating it as a clean exit. */
  dispose(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined; }
  }

  /** Keep the serialized queue alive after a visible storage error. */
  private enqueue(operation: () => Promise<void>): Promise<void> {
    const result = this.chain.then(operation);
    this.chain = result.catch(() => {});
    return result;
  }
}

declare global {
  interface Window {
    go?: { desktop?: { Shell?: DesktopBridge } };
    runtime?: { EventsOn(event: string, listener: (command: unknown) => void): () => void };
  }
}

/** Check real webview layout and disposable editor state, never opening a user's document. */
export function desktopSmoke(workspace: Workspace): string[] {
  const checks: string[] = [];
  const content = workspace.view.contentDOM;
  if (!content.isConnected) { throw new Error("Editor did not mount"); }
  checks.push("mounted");
  if (content.getBoundingClientRect().width <= 0) { throw new Error("Editor has no visible layout"); }
  checks.push("layout");
  const sample = "# Desktop smoke\n\nCafé 🦊 Привет 日本語 中文 العربية";
  workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: sample } });
  if (workspace.source !== sample) { throw new Error("Unicode source changed"); }
  checks.push("unicode");
  const from = sample.indexOf("Café");
  workspace.view.dispatch({ selection: { anchor: from, head: from + 4 } });
  formatInline(workspace.view, "**");
  if (!workspace.view.dom.querySelector(".fm-strong")) { throw new Error("Visual formatting did not render"); }
  checks.push("format");
  const formatted = workspace.source;
  workspace.setMode(false);
  if (content.getAttribute("aria-label") !== "Markdown source" || workspace.source !== formatted) { throw new Error("Source switch changed the document"); }
  workspace.setMode(true);
  checks.push("modes");
  if (!undo(workspace.view) || workspace.source !== sample || !redo(workspace.view) || workspace.source !== formatted) { throw new Error("History did not restore source"); }
  checks.push("history");
  const parent = "- Draft the outline\n  - [ ] Check references\n- Review the text";
  workspace.replaceDocument("List smoke.md", parent);
  workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.line(1).to } });
  if (!compactListEnter(workspace.view) || String(workspace.source) !== "- Draft the outline\n  - [ ] Check references\n- \n- Review the text") {
    throw new Error("Parent list continuation moved nested tasks");
  }
  workspace.replaceDocument("List smoke.md", "- Parent\n  - [ ] Child\n  - [ ] ");
  workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.length } });
  workspace.setMode(false);
  if (!compactListEnter(workspace.view) || String(workspace.source) !== "- Parent\n  - [ ] Child\n") {
    throw new Error("Empty nested task did not exit in Markdown mode");
  }
  workspace.setMode(true);
  checks.push("lists");
  return checks;
}

/** Run one file action at a time, keeping cancellations/errors separate from acknowledgements. */
export class NativeFiles {
  private busy = false;
  private pendingEvent = false;

  /** Share the persistent workspace; operations never serialize its normalized visual projection. */
  constructor(private readonly workspace: Workspace, private readonly bridge: DesktopBridge, private readonly drafts?: RecoveryDrafts) {}

  /** Consume a Finder request through the same dirty-document decision as Open. */
  async requested(): Promise<void> {
    if (this.busy) { this.pendingEvent = true; return; }
    this.busy = true;
    this.workspace.setFileBusy(true);
    try {
      if (!await this.bridge.HasRequestedDocument()) { return; }
      if (!await this.mayLeave("open")) { await this.bridge.DismissRequestedDocument(); return; }
      const result = await this.bridge.OpenRequestedDocument();
      if (!result.cancelled) { await this.accept(result); }
    } catch (error) {
      this.workspace.showNotice(error instanceof Error ? error.message : String(error));
    } finally {
      this.workspace.setFileBusy(false);
      this.busy = false;
      this.workspace.view.focus();
      if (this.pendingEvent) { this.pendingEvent = false; void this.requested(); }
    }
  }

  /** Reopen a native recent entry only after the ordinary unsaved choice. */
  async recent(id: string): Promise<void> {
    if (this.busy) { return; }
    this.busy = true;
    this.workspace.setFileBusy(true);
    try {
      if (!await this.mayLeave("open")) { return; }
      await this.accept(await this.bridge.OpenRecentDocument(id));
    } catch (error) {
      this.workspace.showNotice(error instanceof Error ? error.message : String(error));
    } finally {
      this.workspace.setFileBusy(false);
      this.busy = false;
      this.workspace.view.focus();
      if (this.pendingEvent) { this.pendingEvent = false; void this.requested(); }
    }
  }

  private async accept(result: NativeDocument): Promise<void> {
    if (result.cancelled) { return; }
    if (result.template) {
      this.workspace.restoreDraft(result.name, result.source);
      await this.drafts?.clear();
      this.drafts?.changed();
      this.workspace.showNotice(result.imageLinksWarning
        ? "New draft from template. Relative image links may need their assets copied beside the saved file."
        : "New draft from template. Save it to choose a destination.");
      return;
    }
    this.workspace.replaceDocument(result.name, result.source);
    await this.drafts?.clear();
    this.workspace.showNotice("");
  }

  /** Keep the editor locked while the chooser copies an asset, then insert its reference. */
  async image(): Promise<void> {
    if (this.busy) { return; }
    this.busy = true;
    this.workspace.setFileBusy(true);
    try {
      const result = await this.bridge.ImportImage();
      if (!result.cancelled) { this.workspace.insertImage(result.path); }
    } catch (error) {
      this.workspace.showNotice(error instanceof Error ? error.message : String(error));
    } finally {
      this.workspace.setFileBusy(false);
      this.busy = false;
      this.workspace.view.focus();
    }
  }

  /** Keep the insertion selection stable while reading a snippet, then unlock for one undoable edit. */
  async snippet(): Promise<void> {
    if (this.busy) { return; }
    this.busy = true;
    this.workspace.setFileBusy(true);
    try {
      const result = await this.bridge.ReadSnippet();
      if (!result.cancelled) {
        this.workspace.setFileBusy(false);
        if (this.workspace.insertSnippet(result.source) && result.imageLinksWarning) {
          this.workspace.showNotice("Snippet inserted. Relative image links use this document's folder; copy the required assets and check the references.");
        }
      }
    } catch (error) {
      this.workspace.showNotice(error instanceof Error ? error.message : String(error));
    } finally {
      this.workspace.setFileBusy(false);
      this.busy = false;
      this.workspace.view.focus();
      if (this.pendingEvent) { this.pendingEvent = false; void this.requested(); }
    }
  }

  /** Save the exact current snapshot and acknowledge only a successful disk commit. */
  private async save(saveAs: boolean): Promise<"saved" | "cancelled" | "reloaded"> {
    const result = await this.bridge.SaveDocument(this.workspace.source, saveAs);
    if (result.cancelled) { return "cancelled"; }
    if (result.reloaded) {
      this.workspace.replaceDocument(result.name, result.source);
      await this.drafts?.clear();
      this.workspace.showNotice("Disk version loaded. Review it before continuing.");
      return "reloaded";
    }
    this.workspace.markSaved(result.name, result.source);
    await this.drafts?.clear();
    this.workspace.showNotice(result.imageLinksWarning ? "Saved a rescue copy. Check relative image links in the new folder." : "");
    return "saved";
  }

  /** Require a complete native choice before replacing or closing a dirty document. */
  private async mayLeave(action: "new" | "open" | "close"): Promise<boolean> {
    if (!this.workspace.dirty) { return true; }
    const choice = await this.bridge.ConfirmUnsaved(action);
    if (choice === "cancel") { return false; }
    if (choice === "discard") { return true; }
    if (choice === "save") { return await this.save(false) === "saved"; }
    throw new Error("Unknown unsaved-changes choice");
  }

  /** Execute menu/toolbar actions; failed operations retain buffer, history and saved baseline. */
  async command(action: FileCommand): Promise<void> {
    if (this.busy) { return; }
    this.busy = true;
    this.workspace.setFileBusy(true);
    try {
      if (action === "export-html" || action === "export-pdf" || action === "copy-formatted") {
        const source = this.workspace.source;
        const name = this.workspace.name;
        const version = await this.bridge.BuildIdentifier();
        // All rich outputs share the same limited front-matter profile. Keeping
        // it in the body would render metadata as stray Markdown paragraphs.
        const document = exportMetadata(source);
        const rendered = await renderNativeMarkdownHtml(document.body, {
          filename: name, version, date: new Date().toISOString().slice(0, 10),
          document: document.metadata,
        }, this.bridge);
        if (action === "copy-formatted") {
          await this.bridge.CopyFormatted(formattedClipboardHtml(rendered.html), formattedClipboardText(rendered.html));
          this.workspace.showNotice(rendered.warnings.length
            ? `Copied formatted text with ${rendered.warnings.length} content warning${rendered.warnings.length === 1 ? "" : "s"}. Review missing images or unsupported Markdown.`
            : "Copied formatted text.");
          return;
        }
        const result = action === "export-pdf"
          ? await this.bridge.ExportPDF(standaloneHtml(name, rendered.html, true))
          : await this.bridge.ExportHTML(standaloneHtml(name, rendered.html));
        if (!result.cancelled) {
          this.workspace.showNotice(rendered.warnings.length
            ? `Exported ${result.name} with ${rendered.warnings.length} content warning${rendered.warnings.length === 1 ? "" : "s"}. Review missing images or unsupported Markdown.`
            : `Exported ${result.name}.`);
        }
        return;
      }
      if (action === "save" || action === "save-as") {
        await this.save(action === "save-as");
        return;
      }
      if (!await this.mayLeave(action === "new-from-template" ? "new" : action)) { return; }
      const result = action === "new" ? await this.bridge.NewDocument()
        : action === "new-from-template" ? await this.bridge.NewFromTemplate()
        : await this.bridge.OpenDocument();
      await this.accept(result);
    } catch (error) {
      this.workspace.showNotice(error instanceof Error ? error.message : String(error));
    } finally {
      this.workspace.setFileBusy(false);
      this.busy = false;
      this.workspace.view.focus();
      if (this.pendingEvent) { this.pendingEvent = false; void this.requested(); }
    }
  }

  /** Resolve a native close request after any save has succeeded, or re-arm on failure. */
  async close(): Promise<void> {
    if (this.busy) {
      // A close during another modal action cannot bypass that action's acknowledgement.
      await this.bridge.ResolveClose(false).catch((error: unknown) => this.workspace.showNotice(String(error)));
      return;
    }
    this.busy = true;
    this.workspace.setFileBusy(true);
    let resolved = false;
    try {
      const approved = await this.mayLeave("close");
      if (approved) { await this.drafts?.clear(); }
      this.workspace.allowNativeClose(approved);
      await this.bridge.ResolveClose(approved);
      resolved = true;
    } catch (error) {
      this.workspace.showNotice(error instanceof Error ? error.message : String(error));
    } finally {
      if (!resolved) {
        this.workspace.allowNativeClose(false);
        // The first failure explains the blocked close; a second resolver error
        // must not replace it with the less useful "no request pending" message.
        await this.bridge.ResolveClose(false).catch(() => {});
      }
      this.workspace.setFileBusy(false);
      this.busy = false;
    }
  }

}

/** Exercise real Go save/reopen bridge calls exclusively against the host's temporary smoke directory. */
async function fileSmoke(workspace: Workspace, bridge: DesktopBridge, drafts: RecoveryDrafts): Promise<void> {
  const source = "\ufeff# Café 🦊\r\nПривет 日本語\n中文 العربية\r\n";
  await bridge.NewDocument();
  workspace.replaceDocument("Untitled.md", source);
  const saved = await bridge.SaveDocument(workspace.source, true);
  if (saved.cancelled || saved.source !== source) { throw new Error("Native Save As did not preserve bytes"); }
  workspace.markSaved(saved.name, saved.source);
  const image = await bridge.ImportImage();
  if (image.cancelled || image.path !== "images/smoke.png") { throw new Error("Native image import did not return a relative asset"); }
  if (!await bridge.ResolveImage(image.path).then(value => value.startsWith("data:image/png;base64,"))) { throw new Error("Native image resolver lost the asset"); }
  if (await bridge.ResolveImage("images/missing.png") !== "") { throw new Error("Missing image did not remain visible as unavailable"); }
  // Exercise the HTML renderer against the same chooser-bound native asset,
  // including its missing-image and inert-HTML fallbacks, before export exists.
  const rendered = await renderNativeMarkdownHtml(
    `# Café 🦊\n\n![local](${image.path}) ![missing](images/missing.png)\n\n<script>unsafe()</script>`,
    { filename: saved.name, version: "smoke", date: "2026-11-11" }, bridge,
  );
  if (!rendered.html.includes('<img src="data:image/png;base64,') || !rendered.html.includes("[Image: missing]") || rendered.html.includes("<script>") || !rendered.html.includes(`Generated from ${saved.name}, smoke/`) || workspace.source !== source) {
    throw new Error("Native HTML image rendering lost safety or provenance");
  }
  const exported = await bridge.ExportHTML(standaloneHtml(saved.name, rendered.html));
  if (exported.cancelled || exported.name !== "smoke.html" || workspace.source !== source || workspace.dirty) {
    throw new Error("Native HTML export changed the Markdown document");
  }
  const links = await renderNativeMarkdownHtml(
    "<reader@example.com> [mail](mailto:team@example.com) [web](https://example.com/check) [unsafe](javascript:alert(1))",
    { filename: saved.name, version: "smoke", date: "2026-11-11" }, bridge,
  );
  const pdf = await bridge.ExportPDF(standaloneHtml(saved.name, links.html, true));
  if (pdf.cancelled || pdf.name !== "smoke.pdf" || workspace.source !== source || workspace.dirty) {
    throw new Error("Native PDF link export changed the Markdown document");
  }
  if (workspace.dirty) { throw new Error("Native save did not clear dirty status"); }
  await bridge.NewDocument();
  const reopened = await bridge.OpenDocument();
  if (reopened.cancelled || reopened.source !== source) { throw new Error("Native reopen changed source"); }
  const edited = source + "Saved twice.\r\n";
  const updated = await bridge.SaveDocument(edited, false);
  if (updated.cancelled || updated.source !== edited) { throw new Error("Native Save did not acknowledge edits"); }
  await bridge.NewDocument();
  const again = await bridge.OpenDocument();
  if (again.source !== edited || again.cancelled) { throw new Error("Native save/reopen lost edits"); }
  const copied = await bridge.SaveDocument(again.source, true);
  if (copied.cancelled || copied.name === saved.name || copied.source !== edited) { throw new Error("Native Save As did not create a separate file"); }
  workspace.replaceDocument(copied.name, copied.source);
  if (await bridge.ConfirmUnsaved("close") !== "discard") { throw new Error("Native unsaved dialog bridge did not resolve"); }
  await drafts.clear();
  await bridge.WriteRecoveryDraft("# Recovered 🦊\r\n");
  const recovered = await bridge.OfferRecovery();
  if (!recovered.recovered || recovered.source !== "# Recovered 🦊\r\n") { throw new Error("Native recovery changed the draft"); }
  await bridge.ClearRecoveryDraft();
  const template = await bridge.NewFromTemplate();
  if (template.cancelled || !template.template || !template.name.endsWith("-copy.md")) { throw new Error("Template did not create an unsaved copy"); }
  workspace.restoreDraft(template.name, template.source);
  if (!workspace.dirty) { throw new Error("Template copy incorrectly started clean"); }
  const snippet = await bridge.ReadSnippet();
  if (snippet.cancelled || !snippet.source) { throw new Error("Native snippet reader returned no source"); }
  workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.length } });
  if (!workspace.insertSnippet(`\n\n${snippet.source}`)) { throw new Error("Native snippet was not inserted"); }
  const withSnippet = workspace.source;
  if (!undo(workspace.view) || workspace.source !== template.source || !redo(workspace.view) || workspace.source !== withSnippet) {
    throw new Error("Template snippet Undo/Redo changed unrelated source");
  }
  const savedTemplate = await bridge.SaveDocument(withSnippet, false);
  if (savedTemplate.cancelled || savedTemplate.source !== withSnippet) { throw new Error("Template copy could not choose a new Save destination"); }
  workspace.markSaved(savedTemplate.name, savedTemplate.source);
  const templateCopy = await bridge.OpenDocument();
  if (templateCopy.cancelled || templateCopy.source !== withSnippet) { throw new Error("Saved template copy did not reopen exactly"); }
  await drafts.clear();
}

/** Adapt the toolbar and native events; the browser retains its existing import/download workflow. */
export async function connectDesktop(workspace: Workspace, bridge: DesktopBridge | undefined): Promise<void> {
  if (!bridge) { return; }
  workspace.setFileBusy(true);
  let smoke: boolean;
  let initial: NativeDocument;
  let recovered: NativeDocument = { name: "", source: "", cancelled: true };
  let recoveryError = "";
  try {
    smoke = await bridge.Smoke();
    // A reloaded webview starts untitled; never retain an old native path behind a blank buffer.
    initial = await bridge.NewDocument();
    try { recovered = await bridge.OfferRecovery(); }
    catch (error) { recoveryError = error instanceof Error ? error.message : String(error); }
  } finally {
    workspace.setFileBusy(false);
  }
  // The identity link is presentation in the app, not a navigation/reload action.
  document.querySelector(".brand")!.removeAttribute("href");
  document.querySelector(".prototype-tag")!.textContent = "M3 · In development";
  document.querySelector(".prototype-note")!.textContent = "Development build · Unsaved edits are kept in private recovery drafts until saved or discarded.";
  document.querySelector<HTMLButtonElement>('[data-action="open"]')!.textContent = "Open…";
  const save = document.querySelector<HTMLButtonElement>('[data-action="download"]')!;
  save.dataset.action = "save";
  save.textContent = "Save";
  document.querySelector<HTMLElement>("[data-export-control]")!.hidden = false;
  for (const action of ["new", "new-from-template", "save-as", "copy-formatted", "export-html", "export-pdf"]) { document.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!.hidden = false; }
  const drafts = new RecoveryDrafts(workspace, bridge, !!recoveryError);
  const files = new NativeFiles(workspace, bridge, drafts);
  if (!window.runtime?.EventsOn) { throw new Error("Native event bridge is unavailable"); }
  const unsubscribeCommand = window.runtime.EventsOn("document:command", (command) => {
    if (command === "about") {
      void bridge.BuildIdentifier().then(identifier => workspace.showAbout(identifier)).catch(error => workspace.showNotice(String(error)));
      return;
    }
    if (command === "new" || command === "new-from-template" || command === "open" || command === "save" || command === "save-as" || command === "copy-formatted" || command === "export-html" || command === "export-pdf") { void files.command(command); }
    if (command === "open-requested") { void files.requested(); }
  });
  const unsubscribeClose = window.runtime.EventsOn("document:close-request", () => { void files.close(); });
  // Do not clear a recovered or unreadable draft during the startup document reset.
  if (recovered.recovered) { workspace.restoreDraft(recovered.name, recovered.source); workspace.setRecoveryStatus("saved"); }
  else { workspace.replaceDocument(initial.name, initial.source); }
  workspace.configureFiles((command) => { void files.command(command); }, () => {
    void bridge.SetDocumentTitle(document.title).catch((error: unknown) => workspace.showNotice(String(error)));
    drafts.changed();
  }, () => { drafts.dispose(); unsubscribeCommand?.(); unsubscribeClose?.(); });
  workspace.configureImages(() => { void files.image(); }, (relative) => bridge.ResolveImage(relative));
  workspace.configureSnippets(() => { void files.snippet(); });
  workspace.configureCodeCopy((code) => bridge.CopyCode(code));
  const recent = document.querySelector<HTMLElement>(".recent-files")!;
  const refreshRecent = async () => {
    const list = recent.querySelector<HTMLElement>("[data-recent-list]")!;
    list.replaceChildren();
    const entries = await bridge.RecentDocuments();
    if (!entries.length) { list.textContent = "No recent files"; return; }
    for (const entry of entries) {
      const button = document.createElement("button");
      button.type = "button";
      const name = document.createElement("span");
      name.textContent = entry.name;
      const folder = document.createElement("small");
      folder.textContent = entry.folder;
      button.append(name, folder);
      button.title = entry.path;
      button.setAttribute("aria-label", `${entry.name} — ${entry.path}`);
      button.addEventListener("click", () => { void files.recent(entry.id); });
      list.append(button);
    }
  };
  workspace.configureRecent(refreshRecent);
  void bridge.SetDocumentTitle(document.title).catch((error: unknown) => workspace.showNotice(String(error)));
  if (recoveryError) { workspace.showNotice(recoveryError); }
  await bridge.CloseReady();
  await bridge.ReadyForFileOpen();
  if (!smoke) { return; }
  let checks: string[] = [];
  let error = "";
  try {
    checks = desktopSmoke(workspace);
    await fileSmoke(workspace, bridge, drafts);
    checks.push("files", "images", "html-export", "pdf-links", "templates-snippets", "close-choice");
  }
  catch (failure) { error = failure instanceof Error ? failure.message : "Webview smoke failed"; }
  await bridge.ReportReady({ ok: !error, checks, error });
}
