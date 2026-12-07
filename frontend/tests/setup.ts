// SPDX-License-Identifier: GPL-3.0-only
import { vi } from "vitest";
import { TextDecoder, TextEncoder } from "node:util";

/** jsdom does not lay out text; stable geometry keeps editor transactions testable. */
class TestResizeObserver {
  /** Layout observations are supplied by the real browser smoke test instead. */
  observe(): void {}
  /** No layout subscription is created in the DOM test environment. */
  unobserve(): void {}
  /** No native resources are held by this test observer. */
  disconnect(): void {}
}
Object.defineProperty(globalThis, "ResizeObserver", { value: TestResizeObserver, configurable: true });
Object.defineProperty(globalThis, "TextDecoder", { value: TextDecoder, configurable: true });
Object.defineProperty(globalThis, "TextEncoder", { value: TextEncoder, configurable: true });
Range.prototype.getClientRects = vi.fn(() => [] as unknown as DOMRectList);
Range.prototype.getBoundingClientRect = vi.fn(() => new DOMRect());
