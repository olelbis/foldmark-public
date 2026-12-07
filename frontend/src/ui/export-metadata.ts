// SPDX-License-Identifier: GPL-3.0-only

import type { ExportMetadata } from "../editor/html";
import { normalizeSource } from "../editor/source";

/** Read only simple scalar fields. Complex YAML remains visible as Markdown. */
export function exportMetadata(source: string): { body: string; metadata?: ExportMetadata } {
  const lines = normalizeSource(source).split("\n");
  if (lines[0] !== "---") { return { body: source }; }
  const close = lines.slice(1, 18).findIndex((line) => line === "---");
  if (close < 0) { return { body: source }; }
  const fields: Record<string, string> = {};
  for (const line of lines.slice(1, close + 1)) {
    const match = /^(title|version|author|date|responsible):\s*(.{1,160})$/i.exec(line);
    if (!match || /[\u0000-\u001f\u007f]/.test(match[2] ?? "")) { return { body: source }; }
    const key = match[1]!.toLowerCase();
    if (key in fields) { return { body: source }; }
    fields[key] = match[2]!.trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  if (!Object.keys(fields).length) { return { body: source }; }
  return { body: lines.slice(close + 2).join("\n"), metadata: fields };
}
