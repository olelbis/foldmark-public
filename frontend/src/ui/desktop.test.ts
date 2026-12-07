// SPDX-License-Identifier: GPL-3.0-only
import { Transaction } from "@codemirror/state";
import { undo } from "@codemirror/commands";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Workspace, sampleDocument } from "./workspace";
import { connectDesktop, desktopSmoke, NativeFiles, RecoveryDrafts } from "./desktop";
import type { DesktopBridge, NativeDocument, NativeRecent } from "./desktop";

/** Model only native acknowledgements; file persistence itself is covered by Go and packaged smoke. */
function nativeBridge(smoke = false) {
  let saved = "";
  let filename = "";
  let recoverySource: string | null = null;
  let count = 0;
  return {
    Smoke: vi.fn(async () => smoke),
    ReportReady: vi.fn(),
    NewDocument: vi.fn(async () => ({ name: "Untitled.md", source: "", cancelled: false })),
    OpenDocument: vi.fn(async () => ({ name: filename, source: saved, cancelled: false })),
    NewFromTemplate: vi.fn(async () => ({ name: "runbook-copy.md", source: "# Template", cancelled: false, template: true })),
    ReadSnippet: vi.fn(async () => ({ name: "checklist.md", source: "- [ ] Check", cancelled: false, imageLinksWarning: false })),
    ReadyForFileOpen: vi.fn(async () => {}),
    HasRequestedDocument: vi.fn(async () => false),
    DismissRequestedDocument: vi.fn(async () => {}),
    OpenRequestedDocument: vi.fn(async () => ({ name: filename, source: saved, cancelled: false })),
    RecentDocuments: vi.fn(async (): Promise<NativeRecent[]> => []),
    OpenRecentDocument: vi.fn(async (_id: string) => ({ name: filename, source: saved, cancelled: false })),
    SaveDocument: vi.fn(async (source: string, saveAs: boolean): Promise<NativeDocument> => {
      if (saveAs || !filename) { filename = `roundtrip-${++count}.md`; }
      saved = source;
      return { name: filename, source, cancelled: false };
    }),
    BuildIdentifier: vi.fn(async () => "v0.0.2-alpha.1 (test)"),
    ExportHTML: vi.fn(async (_html: string) => ({ name: "smoke.html", cancelled: false })),
    ExportPDF: vi.fn(async (_html: string) => ({ name: "smoke.pdf", cancelled: false })),
    CopyFormatted: vi.fn(async (_html: string, _plain: string) => {}),
    CopyCode: vi.fn(async (_code: string) => {}),
    ImportImage: vi.fn(async () => ({ path: "images/smoke.png", cancelled: false })),
    ResolveImage: vi.fn(async (relative: string): Promise<string> => relative === "images/missing.png" ? "" : "data:image/png;base64,iVBORw0KGgo="),
    ConfirmUnsaved: vi.fn(async (): Promise<"save" | "discard" | "cancel"> => "discard"),
    WriteRecoveryDraft: vi.fn(async (source: string) => { recoverySource = source; }),
    ClearRecoveryDraft: vi.fn(async () => { recoverySource = null; }),
    OfferRecovery: vi.fn(async (): Promise<NativeDocument> => recoverySource === null
      ? { name: "", source: "", cancelled: true }
      : { name: "Recovered draft.md", source: recoverySource, cancelled: false, recovered: true }),
    CloseReady: vi.fn(async () => {}),
    ResolveClose: vi.fn(async (_approved: boolean) => {}),
    SetDocumentTitle: vi.fn(async () => {}),
  } satisfies DesktopBridge;
}

let root: HTMLDivElement;
let workspace: Workspace;

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  workspace = new Workspace(root, { read: vi.fn(), download: vi.fn(), confirmDiscard: () => true });
  window.runtime = { EventsOn: vi.fn(() => vi.fn()) };
  vi.spyOn(workspace.view.contentDOM, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 600, 420));
});
afterEach(() => { vi.restoreAllMocks(); workspace.destroy(); root.remove(); delete window.runtime; });

describe("native-shell frontend readiness", () => {
  it("opens a Finder request only after resolving unsaved changes", async () => {
    const bridge = nativeBridge();
    let command: (value: unknown) => void = () => {};
    window.runtime = { EventsOn: vi.fn((name, listener) => {
      if (name === "document:command") { command = listener; }
      return vi.fn();
    }) };
    await connectDesktop(workspace, bridge);
    expect(bridge.ReadyForFileOpen).toHaveBeenCalledOnce();
    edit("unsaved draft");
    bridge.HasRequestedDocument.mockResolvedValue(true);
    bridge.ConfirmUnsaved.mockResolvedValueOnce("cancel");
    command("open-requested");
    await vi.waitFor(() => expect(bridge.DismissRequestedDocument).toHaveBeenCalledOnce());
    expect(bridge.OpenRequestedDocument).not.toHaveBeenCalled();
    expect(workspace.source).toBe("unsaved draft");
    bridge.OpenRequestedDocument.mockResolvedValue({ name: "from-finder.md", source: "# From Finder", cancelled: false });
    command("open-requested");
    await vi.waitFor(() => expect(workspace.source).toBe("# From Finder"));
    expect(workspace.name).toBe("from-finder.md");
  });

  it("shows native recent names and reopens through the unsaved-choice guard", async () => {
    const bridge = nativeBridge();
    bridge.RecentDocuments.mockResolvedValue([{ id: "native-entry", name: "runbook.md", folder: "alpha", path: "/tmp/alpha/runbook.md" }, { id: "other-entry", name: "runbook.md", folder: "beta", path: "/tmp/beta/runbook.md" }]);
    bridge.OpenRecentDocument.mockResolvedValue({ name: "runbook.md", source: "# Recent", cancelled: false });
    await connectDesktop(workspace, bridge);
    const recent = root.querySelector<HTMLElement>(".recent-files")!;
    expect(recent.hidden).toBe(false);
    root.querySelector<HTMLButtonElement>('[data-sidebar-view="recent"]')!.click();
    await vi.waitFor(() => expect(recent.querySelector("button")?.textContent).toBe("runbook.mdalpha"));
    const buttons = recent.querySelectorAll("button");
    expect(buttons[0]!.title).toBe("/tmp/alpha/runbook.md");
    expect(buttons[1]!.title).toBe("/tmp/beta/runbook.md");
    expect(buttons[1]!.textContent).toBe("runbook.mdbeta");
    edit("keep draft");
    bridge.ConfirmUnsaved.mockResolvedValueOnce("cancel");
    recent.querySelector<HTMLButtonElement>("button")!.click();
    await vi.waitFor(() => expect(bridge.ConfirmUnsaved).toHaveBeenCalled());
    expect(bridge.OpenRecentDocument).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(workspace.view.state.readOnly).toBe(false));
    recent.querySelector<HTMLButtonElement>("button")!.click();
    await vi.waitFor(() => expect(workspace.source).toBe("# Recent"));
    expect(bridge.OpenRecentDocument).toHaveBeenCalledWith("native-entry");
  });

  it("keeps the current document if a recent file vanished or a Finder read fails", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const files = new NativeFiles(workspace, bridge);
    bridge.OpenRecentDocument.mockRejectedValue(new Error("selected file is unavailable"));
    await files.recent("missing-entry");
    expect(workspace.source).toBe("");
    expect(root.querySelector(".notice")?.textContent).toBe("selected file is unavailable");
    bridge.HasRequestedDocument.mockResolvedValue(true);
    bridge.OpenRequestedDocument.mockRejectedValue(new Error("open document failed"));
    await files.requested();
    expect(workspace.source).toBe("");
    expect(root.querySelector(".notice")?.textContent).toBe("open document failed");
    bridge.HasRequestedDocument.mockResolvedValue(false);
    await files.requested();
    expect(bridge.OpenRequestedDocument).toHaveBeenCalledOnce();
  });

  it("shows an empty recent list and keeps the dirty document after cancelled recent Open", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const recent = root.querySelector<HTMLElement>(".recent-files")!;
    root.querySelector<HTMLButtonElement>('[data-sidebar-view="recent"]')!.click();
    await vi.waitFor(() => expect(recent.querySelector("[data-recent-list]")?.textContent).toBe("No recent files"));
    edit("draft");
    bridge.ConfirmUnsaved.mockResolvedValueOnce("cancel");
    await new NativeFiles(workspace, bridge).recent("missing-entry");
    expect(bridge.OpenRecentDocument).not.toHaveBeenCalled();
    expect(workspace.source).toBe("draft");
  });

  it("drains a Finder notification received while the first file is opening", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const files = new NativeFiles(workspace, bridge);
    bridge.HasRequestedDocument.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    let finish!: (value: NativeDocument) => void;
    bridge.OpenRequestedDocument.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const first = files.requested();
    await vi.waitFor(() => expect(bridge.OpenRequestedDocument).toHaveBeenCalledOnce());
    await files.requested();
    finish({ name: "queued.md", source: "# Queued", cancelled: false });
    await first;
    await vi.waitFor(() => expect(bridge.HasRequestedDocument).toHaveBeenCalledTimes(2));
    expect(workspace.source).toBe("# Queued");
  });
  it("leaves browser preview unchanged without a native bridge", async () => {
    await connectDesktop(workspace, undefined);
    expect(root.querySelector(".prototype-tag")?.textContent).toBe("M3 · Browser preview");
    expect(root.querySelector<HTMLButtonElement>('[data-action="image"]')?.hidden).toBe(true);
    expect(root.querySelector<HTMLButtonElement>('[data-action="export-html"]')?.hidden).toBe(true);
    expect(workspace.source).toBe(sampleDocument);
  });

  it("starts an untitled native document and enables native commands", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    expect(root.querySelector(".prototype-tag")?.textContent).toBe("M3 · In development");
    expect(root.querySelector<HTMLButtonElement>('[data-action="open"]')?.disabled).toBe(false);
    expect(root.querySelector<HTMLButtonElement>('[data-action="image"]')?.hidden).toBe(false);
    expect(root.querySelector<HTMLButtonElement>('[data-action="copy-formatted"]')?.hidden).toBe(false);
    expect(root.querySelector<HTMLButtonElement>('[data-action="export-html"]')?.hidden).toBe(false);
    expect(workspace.source).toBe("");
    expect(document.title).toContain("Untitled.md");
    expect(bridge.NewDocument).toHaveBeenCalledTimes(1);
    expect(bridge.CloseReady).toHaveBeenCalledTimes(1);
    expect(root.querySelector(".brand")?.hasAttribute("href")).toBe(false);
    expect(bridge.ReportReady).not.toHaveBeenCalled();
  });

  it("reports all real-editor smoke checks through the bridge", async () => {
    const bridge = nativeBridge(true);
    await connectDesktop(workspace, bridge);
    expect(bridge.ReportReady).toHaveBeenCalledWith({ ok: true, checks: ["mounted", "layout", "unicode", "format", "modes", "history", "lists", "files", "images", "html-export", "pdf-links", "templates-snippets", "close-choice"], error: "" });
  });

  it("rejects a native image with a PNG URL prefix but invalid bytes during HTML smoke", async () => {
    const bridge = nativeBridge(true);
    bridge.ResolveImage.mockImplementation(async (relative: string) => relative === "images/missing.png" ? "" : "data:image/png;base64,AAAA");
    await connectDesktop(workspace, bridge);
    expect(bridge.ReportReady).toHaveBeenCalledWith(expect.objectContaining({
      ok: false, error: "Native HTML image rendering lost safety or provenance",
    }));
  });

  it("fails smoke when the editor is disconnected or has no layout", async () => {
    vi.mocked(workspace.view.contentDOM.getBoundingClientRect).mockReturnValue(new DOMRect());
    expect(() => desktopSmoke(workspace)).toThrow("no visible layout");
    const bridge = nativeBridge(true);
    await connectDesktop(workspace, bridge);
    expect(bridge.ReportReady).toHaveBeenCalledWith(expect.objectContaining({ ok: false, error: "Editor has no visible layout" }));
    workspace.view.contentDOM.remove();
    expect(() => desktopSmoke(workspace)).toThrow("did not mount");
  });

  it("does not accept altered Unicode, missing formatting or broken mode/history", () => {
    const source = vi.spyOn(workspace, "source", "get").mockReturnValue("changed");
    expect(() => desktopSmoke(workspace)).toThrow("Unicode source changed");
    source.mockRestore();
    const query = vi.spyOn(workspace.view.dom, "querySelector").mockReturnValue(null);
    expect(() => desktopSmoke(workspace)).toThrow("formatting did not render");
    query.mockRestore();
    const mode = vi.spyOn(workspace, "setMode").mockImplementation(() => {});
    expect(() => desktopSmoke(workspace)).toThrow("Source switch changed");
    mode.mockRestore();
    const dispatch = workspace.view.dispatch.bind(workspace.view);
    vi.spyOn(workspace.view, "dispatch").mockImplementation((...args) => {
      if (args[0] instanceof Transaction && args[0].isUserEvent("undo")) { return; }
      dispatch(...args);
    });
    expect(() => desktopSmoke(workspace)).toThrow("History did not restore");
  });
  it("reports unexpected thrown values as a failed smoke instead of readiness", async () => {
    const dispatch = workspace.view.dispatch.bind(workspace.view);
    vi.spyOn(workspace.view, "dispatch").mockImplementation((...args) => {
      if (args.some(spec => spec && "changes" in spec)) { throw "unexpected"; }
      dispatch(...args);
    });
    const bridge = nativeBridge(true);
    await connectDesktop(workspace, bridge);
    expect(bridge.ReportReady).toHaveBeenCalledWith({ ok: false, checks: [], error: "Webview smoke failed" });
  });

});

/** Dispatch an ordinary edit so dirty/history behavior is real, not mocked. */
function edit(source: string): void {
  workspace.view.dispatch({ changes: { from: 0, to: workspace.view.state.doc.length, insert: source } });
}

describe("native document lifecycle", () => {
  it("inserts one relative image reference after the chooser and keeps cancellation inert", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    workspace.replaceDocument("notes.md", "Draft");
    workspace.view.dispatch({ selection: { anchor: 0, head: 5 } });
    const files = new NativeFiles(workspace, bridge);
    await files.image();
    expect(workspace.source).toBe("![Draft](images/smoke.png)");
    expect(bridge.ImportImage).toHaveBeenCalledTimes(1);
    expect(undo(workspace.view)).toBe(true);
    expect(workspace.source).toBe("Draft");
    bridge.ImportImage.mockResolvedValueOnce({ path: "", cancelled: true });
    await files.image();
    expect(workspace.source).toBe("Draft");
  });
  it("offers a previous draft as dirty untitled work that requires Save", async () => {
    const bridge = nativeBridge();
    bridge.OfferRecovery.mockResolvedValue({ name: "Recovered notes.md", source: "# Recovered\r\n", cancelled: false, recovered: true });
    await connectDesktop(workspace, bridge);
    expect(workspace.source).toBe("# Recovered\r\n");
    expect(workspace.dirty).toBe(true);
    expect(document.title).toContain("Recovered notes.md");
    expect(root.querySelector("[data-status]")?.textContent).toContain("Recovery draft saved");
    expect(bridge.ClearRecoveryDraft).not.toHaveBeenCalled();
    await new NativeFiles(workspace, bridge).command("save");
    expect(bridge.SaveDocument).toHaveBeenCalledWith("# Recovered\r\n", false);
    expect(workspace.dirty).toBe(false);
  });

  it("serializes a pending draft write before clearing it on deliberate discard", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const order: string[] = [];
    let release!: () => void;
    bridge.WriteRecoveryDraft.mockImplementation(() => new Promise<void>(resolve => { release = () => { order.push("write"); resolve(); }; }));
    bridge.ClearRecoveryDraft.mockImplementation(async () => { order.push("clear"); });
    edit("unsaved draft");
    const drafts = new RecoveryDrafts(workspace, bridge);
    const writing = drafts.flush();
    const clearing = drafts.clear();
    await Promise.resolve();
    expect(order).toEqual([]);
    release();
    await Promise.all([writing, clearing]);
    expect(order).toEqual(["write", "clear"]);
    drafts.dispose();
  });

  it("keeps a rejected recovery draft when the clean application closes", async () => {
    const bridge = nativeBridge();
    bridge.OfferRecovery.mockRejectedValue(new Error("Recovery draft failed integrity checks"));
    const listeners = new Map<string, (command: unknown) => void>();
    window.runtime = { EventsOn: vi.fn((event, callback) => { listeners.set(event, callback); return vi.fn(); }) };
    await connectDesktop(workspace, bridge);
    expect(root.querySelector(".notice")?.textContent).toContain("integrity checks");
    listeners.get("document:close-request")!(undefined);
    await vi.waitFor(() => expect(bridge.ResolveClose).toHaveBeenCalledWith(true));
    expect(bridge.ClearRecoveryDraft).not.toHaveBeenCalled();
  });

  it("does not overwrite an unresolved recovery draft after a new edit", async () => {
    const bridge = nativeBridge();
    bridge.OfferRecovery.mockRejectedValue(new Error("Recovery dialog failed"));
    await connectDesktop(workspace, bridge);
    vi.useFakeTimers();
    try {
      edit("new unsaved work");
      await vi.advanceTimersByTimeAsync(600);
      expect(bridge.WriteRecoveryDraft).not.toHaveBeenCalled();
      expect(root.querySelector("[data-status]")?.textContent).toContain("Draft save failed");
      expect(root.querySelector(".notice")?.textContent).toContain("Recovery dialog failed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("loads a conflicted disk version and stops the pending New and Close", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const files = new NativeFiles(workspace, bridge);
    edit("local changes");
    bridge.ConfirmUnsaved.mockResolvedValue("save");
    bridge.SaveDocument.mockResolvedValue({ name: "original.md", source: "external changes", cancelled: false, reloaded: true });
    bridge.NewDocument.mockClear();
    await files.command("new");
    expect(bridge.NewDocument).not.toHaveBeenCalled();
    expect(workspace.source).toBe("external changes");
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("Disk version loaded");
    edit("more local changes");
    await files.close();
    expect(bridge.ResolveClose).toHaveBeenLastCalledWith(false);
    expect(workspace.source).toBe("external changes");
  });

  it("saves exact raw source, updates title and preserves shared history", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "\ufeff# Café 🦊\r\nПривет\nالعربية\r\n";
    workspace.replaceDocument("Untitled.md", source);
    edit("changed\n");
    bridge.NewDocument.mockClear();
    const files = new NativeFiles(workspace, bridge);
    await files.command("save-as");
    expect(bridge.SaveDocument).toHaveBeenCalledWith("\ufeffchanged\r\n", true);
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector("[data-filename]")?.textContent).toBe("roundtrip-1.md");
    root.querySelector<HTMLButtonElement>('[data-action="undo"]')!.click();
    expect(workspace.source).toBe(source);
    expect(workspace.dirty).toBe(true);
    expect(document.title).toContain("●");
  });

  it("exports a standalone HTML copy without saving or changing the Markdown history", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "# Café 🦊\n\n![Kori](images/smoke.png)\n\n<script>unsafe()</script>";
    workspace.replaceDocument("runbook.md", source);
    edit(source + "\n\n**edited**");
    const before = workspace.source;
    const files = new NativeFiles(workspace, bridge);
    await files.command("export-html");
    const html = bridge.ExportHTML.mock.calls[0]?.[0] ?? "";
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("<title>runbook.md</title>");
    expect(html).toContain("<img src=\"data:image/png;base64,");
    expect(html).toContain("Generated from runbook.md, v0.0.2-alpha.1 (test)/");
    expect(html).not.toContain("<script>");
    expect(workspace.source).toBe(before);
    expect(workspace.dirty).toBe(true);
    expect(bridge.SaveDocument).not.toHaveBeenCalled();
    expect(root.querySelector(".notice")?.textContent).toContain("Exported smoke.html");
    expect(undo(workspace.view)).toBe(true);
  });

  it("copies rendered HTML and plain text without saving or changing the Markdown history", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "# Runbook\n\n**Ready** ![Kori](images/smoke.png)\n\n<script>unsafe()</script>";
    workspace.replaceDocument("runbook.md", source);
    edit(source + "\n\nNext step.");
    await new NativeFiles(workspace, bridge).command("copy-formatted");
    const [html, plain] = bridge.CopyFormatted.mock.calls[0] ?? [];
      expect(html).toContain("<strong>Ready</strong>");
      expect(html).toContain('src="data:image/png;base64,');
      expect(html).toContain("Generated from runbook.md");
      expect(html).not.toContain("<script>");
      expect(plain).toContain("Ready Kori");
      expect(workspace.source).toBe(source + "\n\nNext step.");
      expect(workspace.dirty).toBe(true);
      expect(bridge.SaveDocument).not.toHaveBeenCalled();
      expect(root.querySelector(".notice")?.textContent).toContain("Copied formatted text");
      expect(undo(workspace.view)).toBe(true);
  });

  it("sends inert HTML to native PDF export without changing the Markdown", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "# Café 🦊\n\n| Step | State |\n| --- | --- |\n| One | Ready |\n\n```go\nprint('safe')\n```";
    workspace.replaceDocument("runbook.md", source);
    await new NativeFiles(workspace, bridge).command("export-pdf");
    const html = bridge.ExportPDF.mock.calls[0]?.[0] ?? "";
    expect(html).toContain("<h1>Café 🦊</h1>");
    expect(html).toContain("<table>");
    expect(html).toContain("print(&#39;safe&#39;)");
    expect(html).toContain("Generated from runbook.md");
    expect(workspace.source).toBe(source);
    expect(bridge.SaveDocument).not.toHaveBeenCalled();
    expect(root.querySelector(".notice")?.textContent).toContain("Exported smoke.pdf");
  });

  it.each(["export-html", "export-pdf", "copy-formatted"] as const)("preserves email destinations and raw Markdown/history through %s", async (command) => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "\ufeff# Contacts\r\n\r\n<reader+ops@example.com> <https://reader@example.com/path> [Mail](mailto:reader@example.com)\r\n";
    workspace.replaceDocument("contacts.md", source);
    edit(source + "\r\nNext step.");
    const before = workspace.source;
    await new NativeFiles(workspace, bridge).command(command);
    const output = command === "export-html" ? bridge.ExportHTML.mock.calls[0]?.[0]
      : command === "export-pdf" ? bridge.ExportPDF.mock.calls[0]?.[0] : bridge.CopyFormatted.mock.calls[0]?.[0];
    const fragment = document.createElement("template");
    fragment.innerHTML = output ?? "";
    expect(Array.from(fragment.content.querySelectorAll("a"), (anchor) => anchor.getAttribute("href"))).toEqual([
      "mailto:reader+ops@example.com", "https://reader@example.com/path", "mailto:reader@example.com",
    ]);
    expect(fragment.content.textContent).toContain("reader+ops@example.com");
    if (command === "copy-formatted") { expect(bridge.CopyFormatted.mock.calls[0]?.[1]).toContain("reader+ops@example.com"); }
    expect(workspace.source).toBe(before);
    expect(workspace.dirty).toBe(true);
    expect(bridge.SaveDocument).not.toHaveBeenCalled();
    expect(undo(workspace.view)).toBe(true);
    expect(workspace.source).toBe(source);
  });

  it.each((["export-html", "export-pdf", "copy-formatted"] as const).flatMap((command) =>
    ["\n", "\r\n", "\r"].flatMap((newline) => [false, true].flatMap((bom) =>
      [false, true].map((frontmatter) => ({ command, newline, bom, frontmatter }))))))(
    "exports initial BOM/newline blocks through $command (BOM=$bom metadata=$frontmatter newline=$newline)",
    async ({ command, newline, bom, frontmatter }) => {
      const bridge = nativeBridge();
      await connectDesktop(workspace, bridge);
      const prefix = frontmatter ? "---\ntitle: Operations\nversion: 3\n---\n\n" : "";
      const source = (bom ? "\ufeff" : "") + (prefix + "# Café 🦊\n\n**Ready** and <reader@example.com>\n\n## Follow-up\n").replace(/\n/g, newline);
      workspace.replaceDocument("bom-review.md", source);
      edit(source + newline + "Next step.");
      const before = workspace.source;
      // Use a visible text position: focusing a hidden heading marker intentionally adjusts the caret.
      workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.toString().indexOf("Ready") + 2 } });
      const selection = workspace.view.state.selection.main;
      await new NativeFiles(workspace, bridge).command(command);
      const output = command === "export-html" ? bridge.ExportHTML.mock.calls[0]?.[0]
        : command === "export-pdf" ? bridge.ExportPDF.mock.calls[0]?.[0] : bridge.CopyFormatted.mock.calls[0]?.[0];
      const fragment = document.createElement("template");
      fragment.innerHTML = output ?? "";
      expect(fragment.content.querySelector("h1")?.textContent).toBe(frontmatter ? "Operations" : "Café 🦊");
      expect(Array.from(fragment.content.querySelectorAll("h1"), (heading) => heading.textContent)).toContain("Café 🦊");
      expect(fragment.content.querySelector("h2")?.textContent).toBe("Follow-up");
      expect(fragment.content.querySelector("strong")?.textContent).toBe("Ready");
      expect(fragment.content.querySelector("a")?.getAttribute("href")).toBe("mailto:reader@example.com");
      expect(fragment.content.querySelector(".fm-export-meta") !== null).toBe(frontmatter);
      if (command === "copy-formatted") { expect(bridge.CopyFormatted.mock.calls[0]?.[1]).not.toContain("# Café"); }
      expect(workspace.source).toBe(before);
      expect(workspace.dirty).toBe(true);
      expect(workspace.view.state.selection.main.eq(selection)).toBe(true);
      expect(bridge.SaveDocument).not.toHaveBeenCalled();
      expect(undo(workspace.view)).toBe(true);
      expect(workspace.source).toBe(source);
    },
  );

  it("includes front matter in PDF provenance while retaining editable source", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "---\ntitle: Operations\nversion: v3\nauthor: Kori\n---\n# Steps";
    workspace.replaceDocument("runbook.md", source);
    await new NativeFiles(workspace, bridge).command("export-pdf");
    const html = bridge.ExportPDF.mock.calls[0]?.[0] ?? "";
    expect(html).toContain('<header class="fm-export-meta"><h1>Operations</h1>');
    expect(html).toContain("Version v3 · Author: Kori");
    expect(html).toContain("Generated from runbook.md, v3");
    expect(html).not.toContain("title: Operations");
    expect(workspace.source).toBe(source);
  });

  it("uses template metadata in HTML export and formatted copy without rendering raw fields", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "\ufeff---\r\ntitle: Incident review\r\nversion: 3\r\nauthor: Kori\r\ndate: 2026-11-16\r\nresponsible: Operations\r\n---\r\n\r\n# Steps";
    workspace.replaceDocument("review.md", source);
    const files = new NativeFiles(workspace, bridge);
    await files.command("export-html");
    await files.command("copy-formatted");
    const html = bridge.ExportHTML.mock.calls[0]?.[0] ?? "";
    const clipboard = bridge.CopyFormatted.mock.calls[0]?.[0] ?? "";
    for (const output of [html, clipboard]) {
      expect(output).toContain('<header class="fm-export-meta">');
      expect(output).toMatch(/<h1(?: style="[^"]*")?>Incident review<\/h1>/);
      expect(output).toContain("Generated from review.md, 3");
      expect(output).toContain("2026-11-16");
      expect(output).toContain("Operations");
      expect(output).not.toContain("title: Incident review");
      expect(output).not.toContain("author: Kori");
    }
    expect(workspace.source).toBe(source);
  });

  it("reports a pasteboard failure without claiming that the document was copied", async () => {
    const bridge = nativeBridge();
    bridge.CopyFormatted.mockRejectedValueOnce(new Error("pasteboard unavailable"));
    await connectDesktop(workspace, bridge);
    edit("# Keep this source");
    await new NativeFiles(workspace, bridge).command("copy-formatted");
    expect(root.querySelector(".notice")?.textContent).toBe("pasteboard unavailable");
    expect(workspace.source).toBe("# Keep this source");
    expect(workspace.dirty).toBe(true);
    expect(workspace.view.state.readOnly).toBe(false);
  });

  it("keeps the editor unchanged when HTML export is cancelled or fails", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("# draft");
    const files = new NativeFiles(workspace, bridge);
    bridge.ExportHTML.mockResolvedValueOnce({ name: "", cancelled: true });
    await files.command("export-html");
    expect(workspace.source).toBe("# draft");
    expect(workspace.dirty).toBe(true);
    bridge.ExportHTML.mockRejectedValueOnce(new Error("disk full"));
    await files.command("export-html");
    expect(root.querySelector(".notice")?.textContent).toBe("disk full");
    expect(workspace.view.state.readOnly).toBe(false);
  });

  it("shows a relative-image warning after a rescue save", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("![Diagram](images/diagram.png)");
    bridge.SaveDocument.mockResolvedValueOnce({ name: "rescue.md", source: workspace.source, cancelled: false, imageLinksWarning: true });
    await new NativeFiles(workspace, bridge).command("save-as");
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("Check relative image links");
  });

  it("routes toolbar and native menu events through one controller and releases subscriptions", async () => {
    const listeners = new Map<string, (command: unknown) => void>();
    const unsubscribe = vi.fn();
    window.runtime = { EventsOn: vi.fn((event, callback) => { listeners.set(event, callback); return unsubscribe; }) };
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("saved via toolbar");
    root.querySelector<HTMLButtonElement>('[data-action="save"]')!.click();
    await vi.waitFor(() => expect(workspace.dirty).toBe(false));
    expect(bridge.SaveDocument).toHaveBeenCalledWith("saved via toolbar", false);
    listeners.get("document:command")!("new");
    await vi.waitFor(() => expect(workspace.source).toBe(""));
    listeners.get("document:command")!("open");
    await vi.waitFor(() => expect(workspace.source).toBe("saved via toolbar"));
    listeners.get("document:command")!("unexpected");
    expect(bridge.OpenDocument).toHaveBeenCalledTimes(1);
    listeners.get("document:close-request")!(undefined);
    await vi.waitFor(() => expect(bridge.ResolveClose).toHaveBeenLastCalledWith(true));
    workspace.destroy();
    expect(unsubscribe).toHaveBeenCalledTimes(2);
    // Replace the destroyed instance so the shared cleanup remains valid.
    workspace = new Workspace(root, { read: vi.fn(), download: vi.fn(), confirmDiscard: () => true });
  });

  it("keeps current source on cancelled discard, cancelled dialogs and rejected bridge operations", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    bridge.NewDocument.mockClear();
    const files = new NativeFiles(workspace, bridge);
    edit("keep these edits");
    bridge.ConfirmUnsaved.mockResolvedValue("cancel");
    await files.command("new");
    await files.command("open");
    expect(bridge.NewDocument).not.toHaveBeenCalled();
    expect(bridge.OpenDocument).not.toHaveBeenCalled();
    bridge.ConfirmUnsaved.mockResolvedValue("discard");
    bridge.OpenDocument.mockResolvedValue({ name: "", source: "", cancelled: true });
    await files.command("open");
    bridge.SaveDocument.mockResolvedValue({ name: "", source: "", cancelled: true });
    await files.command("save-as");
    expect(workspace.source).toBe("keep these edits");
    expect(workspace.dirty).toBe(true);
    bridge.SaveDocument.mockRejectedValue(new Error("disk full"));
    await files.command("save");
    expect(root.querySelector(".notice")?.textContent).toBe("disk full");
    bridge.NewDocument.mockRejectedValue("native error");
    await files.command("new");
    expect(root.querySelector(".notice")?.textContent).toBe("native error");
    expect(workspace.source).toBe("keep these edits");
    expect(workspace.view.state.readOnly).toBe(false);
  });

  it("opens a template as a dirty draft and saves to a new destination", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const files = new NativeFiles(workspace, bridge);
    await files.command("new-from-template");
    expect(workspace.name).toBe("runbook-copy.md");
    expect(workspace.source).toBe("# Template");
    expect(workspace.dirty).toBe(true);
    expect(root.querySelector(".notice")?.textContent).toContain("Save it to choose a destination");
    await files.command("save");
    expect(bridge.SaveDocument).toHaveBeenCalledWith("# Template", false);
    expect(workspace.dirty).toBe(false);
  });

  it("keeps the current document when a template chooser is cancelled", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("Keep me");
    bridge.NewFromTemplate.mockResolvedValueOnce({ name: "", source: "", cancelled: true, template: true });
    await new NativeFiles(workspace, bridge).command("new-from-template");
    expect(workspace.source).toBe("Keep me");
    expect(workspace.dirty).toBe(true);
  });

  it("saves before replacing a dirty document and retains it when Save is cancelled", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const files = new NativeFiles(workspace, bridge);
    edit("keep this until saved");
    bridge.ConfirmUnsaved.mockResolvedValue("save");
    bridge.SaveDocument.mockResolvedValueOnce({ name: "", source: "", cancelled: true });
    await files.command("new");
    expect(workspace.source).toBe("keep this until saved");
    expect(workspace.dirty).toBe(true);
    expect(bridge.NewDocument).toHaveBeenCalledTimes(1); // Startup only.
    await files.command("open");
    expect(bridge.SaveDocument).toHaveBeenLastCalledWith("keep this until saved", false);
    expect(bridge.OpenDocument).toHaveBeenCalledTimes(1);
    expect(workspace.dirty).toBe(false);
    expect(workspace.source).toBe("keep this until saved");
    edit("another change");
    await files.command("new");
    expect(workspace.source).toBe("");
  });

  it("keeps a successful pre-replacement save if the following Open chooser is cancelled", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("saved but kept open");
    bridge.ConfirmUnsaved.mockResolvedValue("save");
    bridge.OpenDocument.mockResolvedValue({ name: "", source: "", cancelled: true });
    await new NativeFiles(workspace, bridge).command("open");
    expect(workspace.source).toBe("saved but kept open");
    expect(workspace.dirty).toBe(false);
    expect(root.querySelector("[data-filename]")?.textContent).toBe("roundtrip-1.md");
  });

  it("blocks close until Save/Discard/Cancel resolves and preserves edits on failure", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const files = new NativeFiles(workspace, bridge);
    edit("do not lose this");
    bridge.ConfirmUnsaved.mockResolvedValue("cancel");
    await files.close();
    expect(bridge.ResolveClose).toHaveBeenLastCalledWith(false);
    expect(workspace.dirty).toBe(true);
    bridge.ConfirmUnsaved.mockResolvedValue("save");
    bridge.SaveDocument.mockRejectedValueOnce(new Error("disk full"));
    await files.close();
    expect(bridge.ResolveClose).toHaveBeenLastCalledWith(false);
    expect(root.querySelector(".notice")?.textContent).toBe("disk full");
    expect(workspace.source).toBe("do not lose this");
    await files.close();
    expect(bridge.SaveDocument).toHaveBeenLastCalledWith("do not lose this", false);
    expect(bridge.ResolveClose).toHaveBeenLastCalledWith(true);
    expect(workspace.dirty).toBe(false);
  });

  it("releases the browser unload guard only for an approved native discard", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("unsaved");
    const before = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(true);
    await new NativeFiles(workspace, bridge).close();
    expect(bridge.ConfirmUnsaved).toHaveBeenCalledWith("close");
    expect(bridge.ResolveClose).toHaveBeenLastCalledWith(true);
    const after = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it("keeps edits and the original error if native Quit is not acknowledged", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("keep after Quit failure");
    bridge.ResolveClose.mockRejectedValueOnce(new Error("native close did not complete"));
    await new NativeFiles(workspace, bridge).close();
    expect(bridge.ResolveClose).toHaveBeenNthCalledWith(1, true);
    expect(bridge.ResolveClose).toHaveBeenNthCalledWith(2, false);
    expect(root.querySelector(".notice")?.textContent).toBe("native close did not complete");
    expect(workspace.source).toBe("keep after Quit failure");
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
  });

  it("re-arms a close during another modal action without touching the buffer", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("busy work");
    let acknowledge!: (document: NativeDocument) => void;
    bridge.SaveDocument.mockImplementation(() => new Promise(resolve => { acknowledge = resolve; }));
    const files = new NativeFiles(workspace, bridge);
    const pending = files.command("save");
    await files.close();
    expect(bridge.ResolveClose).toHaveBeenCalledWith(false);
    expect(workspace.source).toBe("busy work");
    acknowledge({ name: "saved.md", source: "busy work", cancelled: false });
    await pending;
  });

  it("serializes commands, locks user editing and marks only the saved snapshot clean", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    edit("snapshot");
    let acknowledge!: (document: NativeDocument) => void;
    bridge.SaveDocument.mockImplementation(() => new Promise(resolve => { acknowledge = resolve; }));
    bridge.NewDocument.mockClear();
    const files = new NativeFiles(workspace, bridge);
    const pending = files.command("save");
    expect(workspace.view.state.readOnly).toBe(true);
    await files.command("new");
    expect(bridge.NewDocument).not.toHaveBeenCalled();
    // Programmatic changes can bypass readOnly; acknowledgement must still be snapshot-specific.
    edit("newer edit");
    acknowledge({ name: "saved.md", source: "snapshot", cancelled: false });
    await pending;
    expect(workspace.source).toBe("newer edit");
    expect(workspace.dirty).toBe(true);
    expect(workspace.view.state.readOnly).toBe(false);
  });

  it("renders untrusted filenames literally and surfaces native title errors", async () => {
    const bridge = nativeBridge();
    bridge.SetDocumentTitle.mockRejectedValue("title unavailable");
    await connectDesktop(workspace, bridge);
    workspace.replaceDocument('<img src=x onerror="alert(1)">.md', "safe");
    await vi.waitFor(() => expect(root.querySelector(".notice")?.textContent).toBe("title unavailable"));
    expect(root.querySelector("[data-filename] img")).toBeNull();
    expect(root.querySelector("[data-filename]")?.textContent).toContain("<img");
  });

  it.each(["save-as", "reopen", "save", "second-open", "copy"])("reports failed %s roundtrip instead of a false native smoke pass", async (failure) => {
    const bridge = nativeBridge(true);
    const save = bridge.SaveDocument.getMockImplementation()!;
    const open = bridge.OpenDocument.getMockImplementation()!;
    let saves = 0;
    let opens = 0;
    bridge.SaveDocument.mockImplementation(async (source, saveAs) => {
      const result = await save(source, saveAs);
      saves++;
      if ((failure === "save-as" && saves === 1) || (failure === "save" && saves === 2) || (failure === "copy" && saves === 3)) { result.cancelled = true; }
      return result;
    });
    bridge.OpenDocument.mockImplementation(async () => {
      const result = await open();
      opens++;
      if ((failure === "reopen" && opens === 1) || (failure === "second-open" && opens === 2)) { result.source = "changed"; }
      return result;
    });
    await connectDesktop(workspace, bridge);
    expect(bridge.ReportReady).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });
});

describe("native user-owned snippets", () => {
  it("opens the Insert chooser and edits the current file with one-step Undo/Redo", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    const source = "\ufeffBefore\r\n\r\nold\r\n\r\nAfter\n";
    workspace.replaceDocument("current.md", source);
    const from = workspace.view.state.doc.toString().indexOf("old");
    workspace.view.dispatch({ selection: { anchor: from, head: from + 3 } });
    const item = root.querySelector<HTMLButtonElement>('[data-action="snippet"]')!;
    expect(item.hidden).toBe(false);
    root.querySelector<HTMLButtonElement>('[data-action="insert-menu"]')!.click();
    item.click();
    await vi.waitFor(() => expect(workspace.source).toBe(source.replace("old", "- [ ] Check")));
    expect(workspace.name).toBe("current.md");
    expect(workspace.dirty).toBe(true);
    expect(root.querySelector(".notice")?.textContent).toContain("Snippet inserted");
    root.querySelector<HTMLButtonElement>('[data-action="undo"]')!.click();
    expect(workspace.source).toBe(source);
    root.querySelector<HTMLButtonElement>('[data-action="redo"]')!.click();
    expect(workspace.source).toBe(source.replace("old", "- [ ] Check"));
  });

  it("preserves source, selection and identity after cancellation or a reader failure", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    workspace.replaceDocument("keep.md", "Keep source");
    workspace.view.dispatch({ selection: { anchor: 2, head: 6 } });
    const files = new NativeFiles(workspace, bridge);
    bridge.ReadSnippet.mockResolvedValueOnce({ name: "", source: "", cancelled: true, imageLinksWarning: false });
    await files.snippet();
    bridge.ReadSnippet.mockRejectedValueOnce(new Error("Could not read snippet"));
    await files.snippet();
    expect(workspace.source).toBe("Keep source");
    expect(workspace.name).toBe("keep.md");
    expect(workspace.dirty).toBe(false);
    expect(workspace.view.state.selection.main.from).toBe(2);
    expect(workspace.view.state.selection.main.to).toBe(6);
    expect(workspace.view.state.readOnly).toBe(false);
    expect(root.querySelector(".notice")?.textContent).toContain("Could not read snippet");
  });

  it("serializes the chooser and warns about relative snippet assets only after insertion", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    workspace.replaceDocument("current.md", "Before\n\n");
    workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.length } });
    let finish!: (value: Awaited<ReturnType<typeof bridge.ReadSnippet>>) => void;
    bridge.ReadSnippet.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const files = new NativeFiles(workspace, bridge);
    const pending = files.snippet();
    expect(workspace.view.state.readOnly).toBe(true);
    await files.snippet();
    expect(bridge.ReadSnippet).toHaveBeenCalledOnce();
    finish({ name: "asset.md", source: "![asset](images/local.png)", cancelled: false, imageLinksWarning: true });
    await pending;
    expect(workspace.source).toBe("Before\n\n![asset](images/local.png)");
    expect(root.querySelector(".notice")?.textContent).toContain("this document's folder");
  });
});

describe("template/snippet native smoke failures", () => {
  it.each(["template-cancel", "snippet-cancel", "save-copy-corrupted", "reopen-copy-corrupted"])("does not report success after %s", async failure => {
    const bridge = nativeBridge(true);
    if (failure === "template-cancel") {
      bridge.NewFromTemplate.mockResolvedValue({ name: "", source: "", cancelled: true, template: true });
    }
    if (failure === "snippet-cancel") {
      bridge.ReadSnippet.mockResolvedValue({ name: "", source: "", cancelled: true, imageLinksWarning: false });
    }
    const save = bridge.SaveDocument.getMockImplementation()!;
    bridge.SaveDocument.mockImplementation(async (source, saveAs) => {
      const result = await save(source, saveAs);
      return failure === "save-copy-corrupted" && source.includes("# Template") ? { ...result, source: "corrupted" } : result;
    });
    const open = bridge.OpenDocument.getMockImplementation()!;
    bridge.OpenDocument.mockImplementation(async () => {
      const result = await open();
      return failure === "reopen-copy-corrupted" && result.source.includes("# Template") ? { ...result, source: "corrupted" } : result;
    });
    await connectDesktop(workspace, bridge);
    expect(bridge.ReportReady).toHaveBeenCalledWith(expect.objectContaining({ ok: false }));
  });

  it("resolves a queued Finder request after snippet insertion without bypassing the new dirty state", async () => {
    const bridge = nativeBridge();
    await connectDesktop(workspace, bridge);
    workspace.replaceDocument("keep.md", "Keep\n\n");
    workspace.view.dispatch({ selection: { anchor: workspace.view.state.doc.length } });
    let finish!: (value: Awaited<ReturnType<typeof bridge.ReadSnippet>>) => void;
    bridge.ReadSnippet.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const files = new NativeFiles(workspace, bridge);
    const pending = files.snippet();
    bridge.HasRequestedDocument.mockResolvedValue(true);
    bridge.ConfirmUnsaved.mockResolvedValueOnce("cancel");
    await files.requested();
    finish({ name: "snippet.md", source: "Added", cancelled: false, imageLinksWarning: false });
    await pending;
    await vi.waitFor(() => expect(bridge.DismissRequestedDocument).toHaveBeenCalledOnce());
    expect(workspace.source).toBe("Keep\n\nAdded");
    expect(workspace.name).toBe("keep.md");
    expect(bridge.OpenRequestedDocument).not.toHaveBeenCalled();
  });
});
