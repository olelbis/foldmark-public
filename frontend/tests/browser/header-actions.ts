// SPDX-License-Identifier: GPL-3.0-only
import type { Page } from "@playwright/test";

/** Invoke a user-visible header command, opening its menu through the real button first. */
export async function headerAction(page: Page, menu: "File" | "Export", name: string): Promise<void> {
  await page.getByRole("button", { name: menu, exact: true }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}
