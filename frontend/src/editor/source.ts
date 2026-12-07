// SPDX-License-Identifier: GPL-3.0-only
export const maxMarkdownBytes = 2 * 1024 * 1024;

/** Match the native save/recovery byte limit without encoding small edits. */
export function fitsMarkdownByteLimit(source: string): boolean {
  if (source.length > maxMarkdownBytes) { return false; }
  if (source.length <= Math.floor(maxMarkdownBytes / 3)) { return true; }
  return new TextEncoder().encode(source).byteLength <= maxMarkdownBytes;
}

/** A text replacement indexed in CodeMirror's LF-normalized UTF-16 document. */
export interface SourceChange {
  readonly from: number;
  readonly to: number;
  readonly insert: string;
}

/** Normalize an editing/rendering projection; the original source stays separate. */
export function normalizeSource(source: string): string {
  // The leading UTF-8 BOM belongs to the file bytes, not the editable text.
  return source.replace(/^\ufeff/, "").replace(/\r\n|\r/g, "\n");
}

/** Use the first existing newline convention for newly inserted line breaks. */
export function preferredNewline(source: string): string {
  return source.match(/\r\n|\r|\n/)?.[0] ?? "\n";
}

/** Map a normalized UTF-16 boundary back to the untouched original source. */
export function sourceOffset(source: string, position: number): number {
  if (!Number.isInteger(position) || position < 0) {
    throw new RangeError("The document position must be a nonnegative integer");
  }
  // The BOM has no editor position; normalized offset zero starts after it.
  const bom = source.startsWith("\ufeff") ? 1 : 0;
  const body = source.slice(bom);
  // Lone CR is one raw unit per normalized unit. Only CRLF pairs shift later offsets.
  if (body.indexOf("\r\n") === -1) {
    if (position > body.length) {
      throw new RangeError("The document position is outside the source");
    }
    return bom + position;
  }
  let normalized = 0;
  let raw = bom;
  while (raw < source.length && normalized < position) {
    raw += source[raw] === "\r" && source[raw + 1] === "\n" ? 2 : 1;
    normalized += 1;
  }
  if (normalized !== position) {
    throw new RangeError("The document position is outside the source");
  }
  return raw;
}

/** Apply disjoint editor changes without serializing unrelated Markdown text. */
export function applySourceChanges(source: string, changes: readonly SourceChange[]): string {
  let previousEnd = 0;
  const newline = preferredNewline(source);
  const replacements = changes.map((change) => {
    if (change.to < change.from || change.from < previousEnd) {
      throw new RangeError("Document replacements must be ordered and disjoint");
    }
    previousEnd = change.to;
    const from = sourceOffset(source, change.from);
    return {
      from,
      to: change.to === change.from ? from : sourceOffset(source, change.to),
      insert: normalizeSource(change.insert).replace(/\n/g, newline),
    };
  });
  // Reverse application keeps every offset relative to the original transaction.
  let result = source;
  for (const change of replacements.reverse()) {
    result = result.slice(0, change.from) + change.insert + result.slice(change.to);
  }
  return result;
}

/** Decode supported files strictly, retaining UTF-8 BOM and original newlines. */
export function decodeMarkdown(bytes: Uint8Array): string {
  if (bytes.byteLength > maxMarkdownBytes) {
    throw new Error("This prototype supports Markdown files up to 2 MiB");
  }
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}

/** Remove path components/control characters before suggesting a download name. */
export function markdownFilename(name: string): string {
  const basename = name.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  const safe = basename && basename !== "." && basename !== ".." ? basename : "Untitled.md";
  return /\.md$/i.test(safe) ? safe : `${safe}.md`;
}
