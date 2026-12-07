// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import { headerAction } from "./header-actions";
import type { Page } from "@playwright/test";
import type { DesktopBridge } from "../../src/ui/desktop";
import { normalizeSource } from "../../src/editor/source";

const template = "\ufeff---\r\ntitle: Incident review\r\nversion: 3\r\nauthor: Kori\r\ndate: 2026-11-16\r\nresponsible: Operations\r\n---\r\n\r\n# Steps\r\n\r\nPlaceholder\r\n";
const snippet = "- [ ] Check the result\n- [ ] Notify the owner";

/** Test-only host state observes production controls without a native chooser or real user files. */
declare global {
  interface Window {
    templateReview: { command: (command: string) => void; html: string; pdf: string; rich: string; saved: string; cancelTemplate: boolean; cancelSnippet: boolean; };
  }
}

/** Bind a deterministic chooser-backed host; the production app still owns editing and export. */
async function nativePreview(page: Page): Promise<void> {
  await page.addInitScript(({ template, snippet }) => {
    const record = window.templateReview = { command: (_command: string) => {}, html: "", pdf: "", rich: "", saved: "", cancelTemplate: false, cancelSnippet: false };
    const document = (name: string, source: string) => ({ name, source, cancelled: false });
    window.runtime = { EventsOn(name, listener) { if (name === "document:command") { record.command = listener; } return () => {}; } };
    window.go = { desktop: { Shell: {
      Smoke: async () => false,
      NewDocument: async () => document("Untitled.md", ""),
      OfferRecovery: async () => ({ name: "", source: "", cancelled: true }),
      ReadyForFileOpen: async () => {}, HasRequestedDocument: async () => false,
      RecentDocuments: async () => [], CloseReady: async () => {}, SetDocumentTitle: async () => {},
      WriteRecoveryDraft: async () => {}, ClearRecoveryDraft: async () => {}, ResolveImage: async () => "",
      NewFromTemplate: async () => ({ ...document("runbook-copy.md", template), template: true, cancelled: record.cancelTemplate }),
      ReadSnippet: async () => ({ ...document("checklist.md", snippet), cancelled: record.cancelSnippet }),
      SaveDocument: async (source: string) => { record.saved = source; return document("new-runbook.md", source); },
      BuildIdentifier: async () => "browser-review",
      ExportHTML: async (html: string) => { record.html = html; return { name: "review.html", cancelled: false }; },
      ExportPDF: async (html: string) => { record.pdf = html; return { name: "review.pdf", cancelled: false }; },
      CopyFormatted: async (html: string) => { record.rich = html; },
      ConfirmUnsaved: async () => "discard",
    } as unknown as DesktopBridge } };
  }, { template, snippet });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Copy formatted", exact: true })).toBeVisible();
}

/** Read source positions from the pinned CodeMirror view used by the production editor. */
async function source(page: Page): Promise<string> {
  return page.evaluate(() => (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view.state.doc.toString());
}

test("a template starts an unsaved copy, then HTML, PDF and formatted copy share its metadata", async ({ page }) => {
  await nativePreview(page);
  await page.evaluate(() => window.templateReview.command("new-from-template"));
  await expect(page.locator("[data-filename]").first()).toHaveText("runbook-copy.md");
  expect(await source(page)).toBe(normalizeSource(template));
  await expect(page.getByRole("status")).toContainText("Unsaved changes");
  await headerAction(page, "File", "Save");
  await expect(page.locator("[data-filename]").first()).toHaveText("new-runbook.md");
  expect(await page.evaluate(() => window.templateReview.saved)).toBe(template);
  await headerAction(page, "Export", "HTML…");
  await expect.poll(() => page.evaluate(() => window.templateReview.html)).toContain("Generated from new-runbook.md, 3");
  await headerAction(page, "Export", "PDF…");
  await expect.poll(() => page.evaluate(() => window.templateReview.pdf)).toContain("Generated from new-runbook.md, 3");
  await page.getByRole("button", { name: "Copy formatted", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.templateReview.rich)).toContain("Generated from new-runbook.md, 3");
  const results = await page.evaluate(() => [window.templateReview.html, window.templateReview.pdf, window.templateReview.rich]);
  for (const result of results) {
    expect(result).toContain("Incident review");
    expect(result).toContain("Operations");
    expect(result).toContain("Kori");
    expect(result).toContain("2026-11-16");
    expect(result).not.toContain("title: Incident review");
    expect(result).not.toContain("responsible: Operations");
  }
  expect(await source(page)).toBe(normalizeSource(template));
});

test("Insert Markdown snippet replaces the chosen text with one-step Undo/Redo and retains the file name", async ({ page }) => {
  await nativePreview(page);
  await page.evaluate(() => window.templateReview.command("new-from-template"));
  await expect(page.locator("[data-filename]").first()).toHaveText("runbook-copy.md");
  await page.evaluate(() => {
    const view = (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    const from = view.state.doc.toString().indexOf("Placeholder");
    view.dispatch({ selection: { anchor: from, head: from + "Placeholder".length } });
  });
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Insert Markdown snippet" }).click();
  const expected = normalizeSource(template).replace("Placeholder", snippet);
  await expect.poll(() => source(page)).toBe(expected);
  await expect(page.locator("[data-filename]").first()).toHaveText("runbook-copy.md");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await source(page)).toBe(normalizeSource(template));
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect(await source(page)).toBe(expected);
  await headerAction(page, "File", "Save");
  expect(await page.evaluate(() => window.templateReview.saved)).toBe(template.replace("Placeholder", snippet.replaceAll("\n", "\r\n")));
});

test("cancelled template and snippet selections retain the existing draft and Undo history", async ({ page }) => {
  await nativePreview(page);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill("Keep this draft");
  await page.evaluate(() => { window.templateReview.cancelTemplate = true; window.templateReview.command("new-from-template"); });
  await expect(page.locator("[data-filename]").first()).toHaveText("Untitled.md");
  expect(await source(page)).toBe("Keep this draft");
  await page.evaluate(() => { window.templateReview.cancelSnippet = true; });
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Insert Markdown snippet" }).click();
  expect(await source(page)).toBe("Keep this draft");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await source(page)).toBe("");
});
