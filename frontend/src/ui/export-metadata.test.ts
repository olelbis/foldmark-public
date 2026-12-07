// SPDX-License-Identifier: GPL-3.0-only
import { expect, it } from "vitest";
import { exportMetadata } from "./export-metadata";

it("uses simple document metadata for export without changing source bytes", () => {
  const source = "---\r\ntitle: Runbook\r\nversion: v3\r\nauthor: Kori\r\ndate: 2026-11-13\r\nresponsible: Operations\r\n---\r\n# Steps\r\n";
  const result = exportMetadata(source);
  expect(result).toEqual({ body: "# Steps\n", metadata: {
    title: "Runbook", version: "v3", author: "Kori", date: "2026-11-13", responsible: "Operations",
  } });
  expect(source).toContain("\r\n");
});

it("keeps complex or malformed front matter visible", () => {
  const source = "---\ntitle: Safe\ntags: [a, b]\n---\n# Body";
  expect(exportMetadata(source)).toEqual({ body: source });
  expect(exportMetadata("---\ntitle: Safe\n# Body")).toEqual({ body: "---\ntitle: Safe\n# Body" });
});


it("recognizes the supported profile in BOM-prefixed templates with every preserved newline spelling", () => {
  for (const newline of ["\n", "\r\n", "\r"]) {
    const source = "\ufeff" + ["---", "title: Café 🦊", "version: 3", "author: Kori", "date: 2026-11-16", "responsible: Operations", "---", "", "# Steps"].join(newline);
    expect(exportMetadata(source)).toEqual({ body: "\n# Steps", metadata: { title: "Café 🦊", version: "3", author: "Kori", date: "2026-11-16", responsible: "Operations" } });
    const unsupported = source.replace("responsible: Operations", "tags: [a, b]");
    expect(exportMetadata(unsupported)).toEqual({ body: unsupported });
  }
});
