// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, expect, it, vi } from "vitest";
import { browserPorts } from "./browser";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

it("reads only the selected file's bytes", async () => {
  const file = { arrayBuffer: vi.fn(async () => new Uint8Array([65, 66]).buffer) } as unknown as File;
  expect(await browserPorts.read(file)).toEqual(new Uint8Array([65, 66]));
});

it("downloads a local Blob and releases its temporary URL", () => {
  vi.useFakeTimers();
  Object.defineProperty(URL, "createObjectURL", { value: vi.fn(() => "blob:test"), configurable: true });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  browserPorts.download("notes.md", "# Notes\r\n");
  expect(URL.createObjectURL).toHaveBeenCalled();
  expect(click).toHaveBeenCalled();
  vi.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
});

it("asks before discarding current work", () => {
  vi.spyOn(window, "confirm").mockReturnValue(false);
  expect(browserPorts.confirmDiscard()).toBe(false);
});
