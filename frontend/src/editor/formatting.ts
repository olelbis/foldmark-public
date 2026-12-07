// SPDX-License-Identifier: GPL-3.0-only
import type { EditorState } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";

/** Formatting shared by the entire selection, or surrounding the insertion cursor. */
export interface ActiveFormatting {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly strikethrough: boolean;
  readonly code: boolean;
  readonly quote: boolean;
  readonly link: boolean;
  readonly heading: number;
  readonly list: "none" | "bullet" | "ordered";
  readonly task: boolean;
}

/** Read syntax context without changing the document, selection, or undo history. */
export function activeFormatting(state: EditorState): ActiveFormatting {
  const { from, to } = state.selection.main;
  let bold = false;
  let italic = false;
  let strikethrough = false;
  let code = false;
  let quote = false;
  let link = false;
  let heading = 0;
  let list: ActiveFormatting["list"] = "none";
  let task = false;
  for (let node = syntaxTree(state).resolveInner(from, 1); node; node = node.parent!) {
    // A selection crossing outside a format must not claim that format applies to all of it.
    if (node.to < to) { continue; }
    if (node.name === "StrongEmphasis") { bold = true; }
    if (node.name === "Emphasis") { italic = true; }
    if (node.name === "Strikethrough") { strikethrough = true; }
    if (["InlineCode", "FencedCode", "CodeBlock"].includes(node.name)) { code = true; }
    if (node.name === "Blockquote") { quote = true; }
    if (node.name === "Link" || node.name === "Autolink") { link = true; }
    if (/^(?:ATX|Setext)Heading[1-6]$/.test(node.name)) { heading = Number(node.name.slice(-1)); }
    if (list === "none" && node.name === "BulletList") { list = "bullet"; }
    if (list === "none" && node.name === "OrderedList") { list = "ordered"; }
  }
  // A click after the final glyph resolves outside the heading with forward bias.
  // Block context still belongs to that line; inline emphasis must retain its own boundaries.
  const line = state.doc.lineAt(from);
  if (to <= line.to) {
    // A matching source prefix inside a code fence is text, not a task control.
    syntaxTree(state).iterate({ from: line.from, to: line.to, enter(node) { if (node.name === "TaskMarker") { task = true; } } });
  }
  const blockStart = line.from + (line.text.match(/^[ \t]*/)?.[0].length ?? 0);
  for (let node = syntaxTree(state).resolveInner(blockStart, 1); node; node = node.parent!) {
    if (node.to < to) { continue; }
    if (/^(?:ATX|Setext)Heading[1-6]$/.test(node.name)) { heading = Number(node.name.slice(-1)); }
  }
  return { bold, italic, strikethrough, code, quote, link, heading, list, task };
}

/** Describe the active context in plain English for the visible and accessible status. */
export function formattingLabel(format: ActiveFormatting): string {
  const parts = [format.heading ? `Heading ${format.heading}` : "Paragraph"];
  if (format.list !== "none") { parts.push(format.task ? "Task list" : format.list === "bullet" ? "Bulleted list" : "Numbered list"); }
  if (format.quote) { parts.push("Quote"); }
  if (format.link) { parts.push("Link"); }
  if (format.bold) { parts.push("Bold"); }
  if (format.italic) { parts.push("Italic"); }
  if (format.strikethrough) { parts.push("Strikethrough"); }
  if (format.code) { parts.push("Code"); }
  return parts.join(" · ");
}
