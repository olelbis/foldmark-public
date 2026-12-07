// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Use only a disposable host bridge so the production menu event opens the real About panel. */
async function nativePreview(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const review = (window as unknown as { aboutCommand: () => void });
    window.runtime = { EventsOn(name, callback) { if (name === "document:command") { review.aboutCommand = () => callback("about"); } return () => {}; } };
    window.go = { desktop: { Shell: {
      Smoke: async () => false, NewDocument: async () => ({ name: "Untitled.md", source: "# Keep this\n", cancelled: false }),
      OfferRecovery: async () => ({ name: "", source: "", cancelled: true }), ReadyForFileOpen: async () => {}, HasRequestedDocument: async () => false,
      RecentDocuments: async () => [], CloseReady: async () => {}, SetDocumentTitle: async () => {}, WriteRecoveryDraft: async () => {}, ClearRecoveryDraft: async () => {},
      BuildIdentifier: async () => "v0.1.0-alpha.17 (build 17; test)",
    } as unknown as import("../../src/ui/desktop").DesktopBridge } };
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Copy formatted", exact: true })).toBeVisible();
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`About keeps the document and restores focus with ${reducedMotion} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion }); await nativePreview(page);
    const editor = page.getByRole("textbox", { name: "Document", exact: true }); await editor.focus();
    await page.evaluate(() => (window as unknown as { aboutCommand: () => void }).aboutCommand());
    const dialog = page.getByRole("dialog", { name: "Foldmark", exact: true });
    await expect(dialog).toContainText("v0.1.0-alpha.17 (build 17; test)");
    const kori = dialog.getByRole("button", { name: "Kori", exact: true });
    await kori.press("Enter"); await kori.press("Space"); await kori.press("Enter");
    await expect(dialog).toContainText("Kori says");
    await expect(kori).toHaveCSS("animation-name", reducedMotion === "reduce" ? "none" : "kori-celebrate");
    await page.keyboard.press("Escape"); await expect(dialog).toBeHidden(); await expect(editor).toBeFocused();
    await expect(editor).toContainText("Keep this"); await expect(page.getByRole("status")).toHaveText("No edits");
  });
}

for (const [menu, item, command] of [["File", "Save As…", "save-as"], ["Export", "HTML…", "export-html"]] as const) {
  test(`pointer activates ${menu} ${item} without losing the click on blur`, async ({ page }) => {
    await nativePreview(page);
    await page.evaluate(() => {
      const review = window as unknown as { pointerCommands: string[] };
      review.pointerCommands = [];
      const shell = window.go!.desktop!.Shell!;
      shell.SaveDocument = async (source) => { review.pointerCommands.push("save-as"); return { name: "review.md", source, cancelled: false }; };
      shell.ExportHTML = async () => { review.pointerCommands.push("export-html"); return { name: "review.html", cancelled: false }; };
    });
    await page.getByRole("button", { name: menu, exact: true }).click();
    await page.getByRole("menuitem", { name: item, exact: true }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { pointerCommands: string[] }).pointerCommands)).toEqual([command]);
    await expect(page.getByRole("button", { name: menu, exact: true })).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("textbox", { name: "Document", exact: true })).toContainText("Keep this");
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`Visual code selection is painted above its background in ${colorScheme}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    const source = '\uFEFF# Selection\r\n\r\n```go\r\nconst greeting = "visible selection"\r\nfmt.Println(greeting)\r\n```\r\n';
    await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({ name: "Selection.md", mimeType: "text/markdown", buffer: Buffer.from(source) });
    const line = page.locator(".cm-line.fm-code-line").filter({ hasText: 'const greeting =' });
    await line.click();
    // Home/End select the line on both Linux and macOS; Mod+Arrow selects words on Linux.
    await page.keyboard.press("Home");
    const before = await line.screenshot();
    await page.keyboard.press("Shift+End");
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('const greeting = "visible selection"');
    const selected = await line.screenshot();
    // Compare actual painted pixels, including CodeMirror's sibling selection layer.
    const changed = await page.evaluate(async ({ before, selected }) => {
      const bitmaps = await Promise.all([before, selected].map(bytes => createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/png" }))));
      const pixels = bitmaps.map(bitmap => {
        const canvas = document.createElement("canvas"); canvas.width = bitmap.width; canvas.height = bitmap.height;
        const context = canvas.getContext("2d")!; context.drawImage(bitmap, 0, 0); bitmap.close();
        return context.getImageData(0, 0, canvas.width, canvas.height).data;
      });
      const [oldPixels, newPixels] = pixels;
      if (!oldPixels || !newPixels || oldPixels.length !== newPixels.length) { throw new Error("Code screenshots changed size"); }
      let changed = 0;
      for (let i = 0; i < oldPixels.length; i += 4) {
        if (Math.max(...[0, 1, 2].map(channel => Math.abs(oldPixels[i + channel]! - newPixels[i + channel]!))) > 12) { changed++; }
      }
      return changed;
    }, { before: [...before], selected: [...selected] });
    await page.screenshot({ path: testInfo.outputPath(`code-selection-${colorScheme}.png`) });
    expect(changed).toBeGreaterThan(500);
    await page.keyboard.insertText('const greeting = "replacement"');
    await expect(line).toContainText('"replacement"');
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Markdown source", exact: true })).toContainText('const greeting = "visible selection"');
    await expect(page.getByRole("status")).toHaveText("No edits");
  });
}
