// SPDX-License-Identifier: GPL-3.0-only
import { expect, it } from "vitest";
import { CellDraft } from "./cell-draft";
import { linkTarget } from "./commands";

it("keeps typing, format toggles and local history independent from a document", () => {
  const cell = new CellDraft("");
  expect(cell.format("**")).toBe(false);
  cell.sync("Ready now", 0, 5);
  expect(cell.format("**")).toBe(true); expect(cell.value).toBe("**Ready** now");
  expect(cell.canUndo).toBe(true); cell.history(false); expect(cell.value).toBe("Ready now");
  expect(cell.canRedo).toBe(true); cell.history(true); expect(cell.value).toBe("**Ready** now");
  cell.sync(cell.value, 2, 7); expect(cell.format("**")).toBe(true); expect(cell.value).toBe("Ready now");
  cell.sync(cell.value, 0, 5); cell.format("*"); expect(cell.value).toBe("*Ready* now");
  cell.sync("*Ready* next", 8, 12); expect(cell.value).toBe("*Ready* next");
});

it("reuses inline-link validation and preserves existing autolinks", () => {
  const cell = new CellDraft("Read guide"); cell.sync(cell.value, 5, 10);
  expect(() => cell.link(linkTarget(cell.state), "guide", "javascript:alert(1)")).toThrow("Only http");
  expect(cell.value).toBe("Read guide");
  cell.link(linkTarget(cell.state), "guide", "https://example.com/a b");
  expect(cell.value).toBe("Read [guide](https://example.com/a%20b)");
  cell.history(false); expect(cell.value).toBe("Read guide");
  const auto = new CellDraft("<https://example.com>"); auto.sync(auto.value, 4, 4);
  auto.link(linkTarget(auto.state), "https://example.com", "https://example.org");
  expect(auto.value).toBe("<https://example.org>");
});

it("does not apply prose formatting inside literal code", () => {
  const cell = new CellDraft("`code`"); cell.sync(cell.value, 1, 5);
  expect(cell.format("**")).toBe(false); expect(cell.value).toBe("`code`");
  expect(() => cell.link(linkTarget(cell.state), "code", "https://example.com")).toThrow("Leave code text");
  expect(cell.value).toBe("`code`");
});
