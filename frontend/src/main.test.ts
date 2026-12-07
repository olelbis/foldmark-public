// SPDX-License-Identifier: GPL-3.0-only
import { expect, it, vi } from "vitest";

it("mounts the actual entry point and releases its editor afterward", async () => {
  document.body.innerHTML = '<div id="app"></div>';
  const { workspace } = await import("./main");
  expect(document.querySelector(".cm-editor")).not.toBeNull();
  workspace.destroy();
});

it("fails clearly when the host HTML is missing its root", async () => {
  vi.resetModules();
  document.body.innerHTML = "";
  await expect(import("./main")).rejects.toThrow("Missing application root");
});


it("shows bridge startup failures instead of hiding a broken desktop integration", async () => {
  vi.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  window.go = { desktop: { Shell: { NewDocument: vi.fn(), NewFromTemplate: vi.fn(), ReadSnippet: vi.fn(), OpenDocument: vi.fn(), ReadyForFileOpen: vi.fn(), HasRequestedDocument: vi.fn(), DismissRequestedDocument: vi.fn(), OpenRequestedDocument: vi.fn(), RecentDocuments: vi.fn(), OpenRecentDocument: vi.fn(), SaveDocument: vi.fn(), BuildIdentifier: vi.fn(), ExportHTML: vi.fn(), ExportPDF: vi.fn(), CopyFormatted: vi.fn(), CopyCode: vi.fn(), ImportImage: vi.fn(), ResolveImage: vi.fn(), ConfirmUnsaved: vi.fn(), WriteRecoveryDraft: vi.fn(), ClearRecoveryDraft: vi.fn(), OfferRecovery: vi.fn(), CloseReady: vi.fn(), ResolveClose: vi.fn(), SetDocumentTitle: vi.fn(), Smoke: async () => { throw new Error("bridge offline"); }, ReportReady: async () => {} } } };
  const { workspace } = await import("./main");
  await vi.waitFor(() => expect(document.querySelector(".notice")?.textContent).toBe("bridge offline"));
  expect(document.querySelector<HTMLElement>(".notice")?.hidden).toBe(false);
  workspace.destroy();
  delete window.go;
});
