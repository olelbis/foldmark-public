// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";

// Check actual browser geometry: a long editor must scroll without moving the workspace rail.
test("long documents scroll inside the editor pane while the sidebar stays visible", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 1400 });
  await page.goto("/");
  const navigation = page.getByRole("group", { name: "Document navigation" });
  await expect(navigation).toBeHidden();
  await page.setViewportSize({ width: 1100, height: 520 });
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const lines = Array.from({ length: 120 }, (_, index) => `Note ${index + 1}`);
  await page.getByRole("textbox", { name: "Markdown source" }).fill(`${lines.join("\n")}\nFinal line`);

  const sidebar = page.getByRole("complementary", { name: "Workspace" });
  const editorPane = page.locator(".main-panel");
  const goToStart = page.getByRole("button", { name: "Go to start of document" });
  const goToEnd = page.getByRole("button", { name: "Go to end of document" });
  for (const mode of ["Markdown", "Visual"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await expect(navigation).toBeVisible();
    await goToEnd.click();
    await expect(page.getByText("Final line", { exact: true })).toBeInViewport();
    await expect(goToEnd).toBeDisabled();
    await goToStart.click();
    await expect(page.getByText("Note 1", { exact: true })).toBeInViewport();
    await expect(goToStart).toBeDisabled();
    await editorPane.evaluate(element => { element.scrollTop = element.scrollHeight; });
    await expect(page.getByText("Final line", { exact: true })).toBeInViewport();
    const bounds = await sidebar.boundingBox();
    expect(bounds?.y).toBe(0);
    expect(bounds?.height).toBe(520);
    expect(await editorPane.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // CodeMirror must scroll the containing pane when the caret moves to the end.
    await editorPane.evaluate(element => { element.scrollTop = 0; });
    const textbox = page.getByRole("textbox", { name: mode === "Markdown" ? "Markdown source" : "Document" });
    await textbox.focus();
    await textbox.press("ControlOrMeta+End");
    await expect(page.getByText("Final line", { exact: true })).toBeInViewport();
    expect(await editorPane.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  }

  // A short window gives the sidebar its own scroll instead of clipping its footer.
  await page.setViewportSize({ width: 1100, height: 280 });
  expect(await sidebar.evaluate(element => element.scrollHeight)).toBeGreaterThan(280);
  await sidebar.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(page.locator(".sidebar-bottom")).toBeInViewport();
  expect((await sidebar.boundingBox())?.height).toBe(280);

  // The compact single-column layout keeps the document below its small header.
  await page.setViewportSize({ width: 600, height: 420 });
  const sidebarBounds = await sidebar.boundingBox();
  const editorBounds = await editorPane.boundingBox();
  expect(sidebarBounds).not.toBeNull();
  expect(editorBounds).not.toBeNull();
  expect(editorBounds!.y).toBeGreaterThanOrEqual(sidebarBounds!.y + sidebarBounds!.height);
  await editorPane.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(page.getByText("Final line", { exact: true })).toBeInViewport();
});

// Exercise the real desktop control set: the browser preview has only two file actions.
for (const colorScheme of ["light", "dark"] as const) {
  test(`desktop actions and Insert focus remain visible in ${colorScheme} appearance`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.addInitScript(() => {
      window.runtime = { EventsOn() { return () => {}; } };
      window.go = { desktop: { Shell: {
        Smoke: async () => false,
        NewDocument: async () => ({ name: "Untitled.md", source: "", cancelled: false }),
        OfferRecovery: async () => ({ name: "", source: "", cancelled: true }),
        ReadyForFileOpen: async () => {}, HasRequestedDocument: async () => false,
        RecentDocuments: async () => [], CloseReady: async () => {}, SetDocumentTitle: async () => {},
        WriteRecoveryDraft: async () => {}, ClearRecoveryDraft: async () => {},
      } as unknown as import("../../src/ui/desktop").DesktopBridge } };
    });
    await page.goto("/");
    for (const width of [760, 1000, 1200]) {
      await page.setViewportSize({ width, height: 568 });
      const panel = page.locator(".main-panel");
      const actions = panel.locator(".file-actions button:visible");
      await expect(actions).toHaveCount(3);
      for (const action of await actions.all()) {
        const box = (await action.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await expect(action).toBeInViewport({ ratio: 1 });
      }
      for (const name of ["File", "Export"]) {
        const trigger = page.getByRole("button", { name, exact: true });
        await trigger.focus(); await page.keyboard.press("ArrowDown");
        const popup = page.getByRole("menu", { name, exact: true });
        await expect(popup).toBeInViewport({ ratio: 1 });
        await expect(popup.getByRole("menuitem").first()).toBeFocused();
        await page.keyboard.press("End");
        await expect(popup.getByRole("menuitem").last()).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
      }
      const insert = page.getByRole("button", { name: "Insert", exact: true });
      await insert.click();
      const menu = page.getByRole("menu", { name: "Insert", exact: true });
      const menuBox = (await menu.boundingBox())!;
      const panelBox = (await page.locator(".document-panel").boundingBox())!;
      expect(menuBox.x).toBeGreaterThanOrEqual(panelBox.x);
      expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(panelBox.x + panelBox.width);
      await page.keyboard.press("ArrowDown");
      const item = page.getByRole("menuitem", { name: "Indent list item", exact: true });
      await expect(item).toBeFocused();
      await expect(item).toHaveCSS("outline-style", "solid");
      await expect(item).toHaveCSS("outline-width", "2px");
      await expect(item).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(insert).toBeFocused();
    }
  });
}
