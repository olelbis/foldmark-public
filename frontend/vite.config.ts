// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from "vitest/config";

// Unit coverage includes every owned runtime module, including the UI entry point.
export default defineConfig({
  base: "./",
  server: { host: "127.0.0.1", port: 4174, strictPort: true },
  build: { target: "es2023", sourcemap: process.env.FOLDMARK_PRIVATE_PACKAGE !== "1" },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts"],
      reporter: ["text", "json-summary", "html"],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 75,
        "src/editor/source.ts": { lines: 90, statements: 90 },
        "src/editor/document.ts": { lines: 90, statements: 90 },
        "src/editor/drag.ts": { lines: 90, statements: 90 },
        "src/editor/input.ts": { lines: 90, statements: 90 },
        "src/editor/block-transfer.ts": { lines: 90, statements: 90 },
        "src/editor/cell-draft.ts": { lines: 90, statements: 90 },
        "src/editor/table-edit.ts": { lines: 90, statements: 90 },
        "src/editor/snippets.ts": { lines: 90, statements: 90 },
        "src/ui/desktop.ts": { lines: 90, statements: 90 },
        "src/ui/workspace.ts": { lines: 90, statements: 90 },
      },
    },
  },
});
