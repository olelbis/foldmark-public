// SPDX-License-Identifier: GPL-3.0-only
import { markdownLanguage } from "@codemirror/lang-markdown";
import { tableAlignments } from "./table";
import { normalizeSource } from "./source";

/** Optional document fields shared by HTML/PDF exports and formatted copying. */
export interface ExportMetadata {
  readonly title?: string;
  readonly version?: string;
  readonly author?: string;
  readonly date?: string;
  readonly responsible?: string;
}

/** The parser node members needed by this read-only renderer. */
interface MarkdownNode {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly firstChild: MarkdownNode | null;
  readonly nextSibling: MarkdownNode | null;
}

/** Metadata identifying the Markdown document that remains authoritative. */
export interface HtmlSource {
  readonly filename: string;
  readonly version: string;
  readonly date: string;
  readonly document?: ExportMetadata;
}

/** Only inert raster formats can be embedded in generated HTML. */
export interface ResolvedImage {
  readonly mediaType: "image/png" | "image/jpeg" | "image/gif" | "image/webp";
  readonly bytes: Uint8Array;
}

/** Resolve an image relative to the selected document through a trusted file boundary. */
export type ImageResolver = (relativePath: string) => Promise<ResolvedImage | null>;

/** HTML output and explicit notices about content that could not be represented. */
export interface HtmlResult {
  readonly html: string;
  readonly warnings: readonly string[];
}

/** Escape text and attribute values before placing them in generated HTML. */
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

/** Decode character references used inside destinations before checking the URL scheme. */
function decodeEntity(value: string): string {
  const body = value.slice(1, -1);
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  if (body in named) { return named[body] ?? value; }
  const hexadecimal = /^#x([0-9a-f]+)$/i.exec(body);
  const decimal = /^#([0-9]+)$/.exec(body);
  const codePoint = hexadecimal ? Number.parseInt(hexadecimal[1] ?? "", 16) : decimal ? Number.parseInt(decimal[1] ?? "", 10) : NaN;
  return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
    ? String.fromCodePoint(codePoint) : value;
}

/** Read child nodes in source order without mutating the shared parse tree. */
function children(node: MarkdownNode): MarkdownNode[] {
  const result: MarkdownNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) { result.push(child); }
  return result;
}

/** Normalize reference labels as Markdown does for case and whitespace. */
function referenceKey(label: string): string {
  return label.replace(/^\[|\]$/g, "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Allow web/mail links and document-relative paths, but never active or local-file schemes. */
function safeHref(destination: string): string | null {
  const value = destination.trim().replace(/^<|>$/g, "").replace(/&(?:#[xX][\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, decodeEntity);
  if (!value || /[\u0000-\u0020\u007f\\]/.test(value) || value.startsWith("//")) { return null; }
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(value)?.[1]?.toLowerCase();
  return !scheme || scheme === "https" || scheme === "http" || scheme === "mailto" ? value : null;
}

/** Limit local image paths to descendants of the document directory. */
export function safeImagePath(destination: string): string | null {
  const encoded = destination.trim().replace(/^<|>$/g, "").replace(/&(?:#[xX][\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, decodeEntity);
  if (/%(?:2f|5c)/i.test(encoded)) { return null; }
  let value: string;
  try { value = decodeURIComponent(encoded); }
  catch { return null; }
  while (value.startsWith("./")) { value = value.slice(2); }
  if (!value || value.startsWith("/") || value.startsWith("~") || /[\\%:\u0000-\u001f\u007f?#]/.test(value)) { return null; }
  const parts = value.split("/");
  return parts.every((part) => part !== ".." && part !== "." && part !== "") && !/^[a-z][a-z\d+.-]*:/i.test(value) ? value : null;
}

/** Base64-encode file bytes without adding a package or accepting SVG/script content. */
function imageDataUrl(image: ResolvedImage): string {
  const bytes = image.bytes;
  /** Match a short ASCII signature at a fixed byte offset. */
  const ascii = (from: number, value: string) => [...value].every((character, index) => bytes[from + index] === character.charCodeAt(0));
  const valid = image.mediaType === "image/png" ? [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
    : image.mediaType === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : image.mediaType === "image/gif" ? ascii(0, "GIF87a") || ascii(0, "GIF89a")
        : image.mediaType === "image/webp" && ascii(0, "RIFF") && ascii(8, "WEBP");
  if (!valid) {
    throw new TypeError("Unsupported image format");
  }
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return `data:${image.mediaType};base64,${btoa(binary)}`;
}

/** Render a normalized parsing view as inert HTML without changing the caller's Markdown source. */
export async function renderMarkdownHtml(source: string, metadata: HtmlSource, resolveImage?: ImageResolver): Promise<HtmlResult> {
  // Parse and slice the same BOM-free/LF projection; raw file bytes remain owned by the document.
  source = normalizeSource(source);
  const tree = markdownLanguage.parser.parse(source).topNode as MarkdownNode;
  const warnings: string[] = [];
  const references = new Map<string, string>();
  for (const block of children(tree)) {
    if (block.name !== "LinkReference") { continue; }
    const label = children(block).find((child) => child.name === "LinkLabel");
    const url = children(block).find((child) => child.name === "URL");
    if (label && url) { references.set(referenceKey(source.slice(label.from, label.to)), source.slice(url.from, url.to)); }
  }

  /** Render only the given source range, escaping every unclaimed character. */
  async function inlineRange(node: MarkdownNode, from = node.from, to = node.to): Promise<string> {
    let html = "";
    let position = from;
    for (const child of children(node)) {
      if (child.to <= from || child.from >= to) { continue; }
      if (child.from > position) { html += escapeHtml(source.slice(position, child.from)); }
      html += await inline(child);
      position = child.to;
    }
    if (position < to) { html += escapeHtml(source.slice(position, to)); }
    return html;
  }

  /** Render an inline node; syntax markers never become executable markup. */
  async function inline(node: MarkdownNode): Promise<string> {
    const value = source.slice(node.from, node.to);
    if (["HeaderMark", "QuoteMark", "ListMark", "EmphasisMark", "StrikethroughMark", "LinkMark", "CodeMark", "TaskMarker"].includes(node.name)) { return ""; }
    // The parser recognizes only character references here. In text context the
    // browser decodes them once as characters, never as markup delimiters.
    if (node.name === "Entity") { return value; }
    if (node.name === "Escape") { return escapeHtml(value.slice(1)); }
    if (node.name === "HardBreak") { return "<br>"; }
    if (node.name === "InlineCode") {
      const marks = children(node).filter((child) => child.name === "CodeMark");
      return `<code>${escapeHtml(source.slice(marks[0]?.to ?? node.from, marks.at(-1)?.from ?? node.to))}</code>`;
    }
    const wrapping: Record<string, string> = { Emphasis: "em", StrongEmphasis: "strong", Strikethrough: "del" };
    const tag = wrapping[node.name];
    if (tag) {
      const marks = children(node).filter((child) => child.name.endsWith("Mark"));
      return `<${tag}>${await inlineRange(node, marks[0]?.to ?? node.from, marks.at(-1)?.from ?? node.to)}</${tag}>`;
    }
    if (node.name === "Link" || node.name === "Autolink" || node.name === "Image") {
      const parts = children(node);
      const url = parts.find((child) => child.name === "URL");
      const labelMark = parts.find((child) => child.name === "LinkMark" && (source.slice(child.from, child.to) === "]" || source.slice(child.from, child.to) === ">"));
      const labelStart = parts[0]?.to ?? node.from;
      const labelEnd = labelMark?.from ?? node.to;
      const label = node.name === "Autolink" ? (url ? source.slice(url.from, url.to) : value.slice(1, -1)) : source.slice(labelStart, labelEnd);
      const destination = url ? source.slice(url.from, url.to) : references.get(referenceKey(source.slice(parts.find((child) => child.name === "LinkLabel")?.from ?? node.from, parts.find((child) => child.name === "LinkLabel")?.to ?? node.to))) ?? references.get(referenceKey(label));
      if (node.name === "Image") {
        const path = destination && safeImagePath(destination);
        if (path && resolveImage) {
          try {
            const image = await resolveImage(path);
            if (image) { return `<img src="${imageDataUrl(image)}" alt="${escapeHtml(label)}">`; }
          } catch { /* An unavailable or invalid local image remains visible as a placeholder. */ }
        }
        warnings.push(`Image not embedded: ${label || destination || "unknown"}`);
        return `<span class="fm-missing-image">[Image: ${escapeHtml(label || "missing")}]</span>`;
      }
      // A parser-recognized Autolink without a URI scheme is an angle email.
      // Add mailto only there; explicit web/mail schemes and relative links keep their meaning.
      const target = node.name === "Autolink" && destination && !/^[a-z][a-z\d+.-]*:/i.test(destination)
        ? `mailto:${destination}` : destination;
      const href = target && safeHref(target);
      if (!href) {
        warnings.push(`Link not opened: ${label || destination || "unknown"}`);
        return escapeHtml(label);
      }
      const contents = node.name === "Autolink" ? escapeHtml(label) : await inlineRange(node, labelStart, labelEnd);
      return `<a href="${escapeHtml(href)}">${contents}</a>`;
    }
    if (node.name === "URL" && /^(?:https?:\/\/|www\.)/i.test(value)) {
      const href = safeHref(value.startsWith("www.") ? `https://${value}` : value);
      return href ? `<a href="${escapeHtml(href)}">${escapeHtml(value)}</a>` : escapeHtml(value);
    }
    return inlineRange(node);
  }

  /** Render a block from the existing GFM parse tree. */
  async function block(node: MarkdownNode): Promise<string> {
    const name = node.name;
    if (name === "LinkReference") { return ""; }
    if (/^(?:ATX|Setext)Heading[1-6]$/.test(name)) {
      const level = name.slice(-1);
      const marks = children(node).filter((child) => child.name === "HeaderMark");
      const from = marks[0]?.from === node.from ? marks[0].to : node.from;
      const to = marks.at(-1)?.to === node.to ? marks.at(-1)?.from ?? node.to : node.to;
      return `<h${level}>${(await inlineRange(node, from, to)).trim()}</h${level}>`;
    }
    if (name === "Paragraph") { return `<p>${(await inlineRange(node)).trim()}</p>`; }
    if (name === "Blockquote") {
      const content = (await Promise.all(children(node).filter((child) => child.name !== "QuoteMark").map(block))).join("\n");
      return `<blockquote>${content}</blockquote>`;
    }
    if (name === "BulletList" || name === "OrderedList") {
      const tag = name === "BulletList" ? "ul" : "ol";
      const items = await Promise.all(children(node).filter((child) => child.name === "ListItem").map(block));
      const firstMark = children(children(node)[0] ?? node).find((child) => child.name === "ListMark");
      const start = firstMark && /^\d+[.)]$/.test(source.slice(firstMark.from, firstMark.to))
        ? Number.parseInt(source.slice(firstMark.from, firstMark.to), 10) : 1;
      const startAttribute = tag === "ol" && Number.isSafeInteger(start) && start !== 1 ? ` start="${start}"` : "";
      return `<${tag}${startAttribute}>${items.join("")}</${tag}>`;
    }
    if (name === "ListItem") {
      const content = (await Promise.all(children(node).filter((child) => child.name !== "ListMark").map(block))).join("");
      const task = children(node).some((child) => child.name === "Task");
      return `<li${task ? ' class="fm-task"' : ""}>${content}</li>`;
    }
    if (name === "Task") {
      const checked = /^\[[xX]\]/.test(source.slice(node.from, node.to));
      const mark = children(node).find((child) => child.name === "TaskMarker");
      return `<p><input type="checkbox" disabled${checked ? " checked" : ""}> ${await inlineRange(node, mark?.to ?? node.from)}</p>`;
    }
    if (name === "FencedCode" || name === "CodeBlock") {
      const info = children(node).find((child) => child.name === "CodeInfo");
      const language = info ? source.slice(info.from, info.to).trim().split(/\s+/)[0]?.replace(/[^a-zA-Z0-9_-]/g, "") : "";
      // CodeText spans already include their intervening line breaks.
      const code = children(node).filter((child) => child.name === "CodeText").map((child) => source.slice(child.from, child.to)).join("");
      const label = language ? `<span class="fm-code-language">${escapeHtml(language)}</span>` : "";
      return `${label}<pre><code${language ? ` class="language-${escapeHtml(language)}"` : ""}>${escapeHtml(code)}</code></pre>`;
    }
    if (name === "HorizontalRule") { return "<hr>"; }
    if (name === "Table") {
      const parts = children(node);
      const divider = parts.find((child) => child.name === "TableDelimiter");
      const alignment = divider ? tableAlignments(source.slice(divider.from, divider.to)) : [];
      /** Render one parsed table row with safe fixed alignment styles. */
      async function row(rowNode: MarkdownNode, cellTag: "th" | "td"): Promise<string> {
        const cells = children(rowNode).filter((child) => child.name === "TableCell");
        const html = await Promise.all(cells.map(async (cell, index) => {
          const align = alignment[index];
          return `<${cellTag}${align ? ` style="text-align:${align}"` : ""}>${(await inlineRange(cell)).trim()}</${cellTag}>`;
        }));
        return `<tr>${html.join("")}</tr>`;
      }
      const header = parts.find((child) => child.name === "TableHeader");
      const body = await Promise.all(parts.filter((child) => child.name === "TableRow").map((rowNode) => row(rowNode, "td")));
      return `<table>${header ? `<thead>${await row(header, "th")}</thead>` : ""}<tbody>${body.join("")}</tbody></table>`;
    }
    if (name === "HTMLBlock") { warnings.push("Raw HTML kept as visible text"); }
    else { warnings.push(`Unsupported Markdown block: ${name}`); }
    return `<p>${escapeHtml(source.slice(node.from, node.to))}</p>`;
  }

  const contents = (await Promise.all(children(tree).map(block))).filter(Boolean).join("\n");
  const document = metadata.document;
  const heading = document ? `<header class="fm-export-meta"><h1>${escapeHtml(document.title || metadata.filename)}</h1><p>${[
    document.version && `Version ${document.version}`, document.author && `Author: ${document.author}`,
    document.date && `Date: ${document.date}`, document.responsible && `Responsible: ${document.responsible}`,
  ].filter(Boolean).map((part) => escapeHtml(part as string)).join(" · ")}</p></header>\n` : "";
  const sourceVersion = document?.version ? `, ${document.version}` : "";
  const provenance = `Generated from ${metadata.filename}${sourceVersion}, ${metadata.version}/${metadata.date}`;
  return { html: `${heading}${contents}\n<footer>${escapeHtml(provenance)}</footer>`, warnings };
}
