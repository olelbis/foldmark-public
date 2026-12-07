// SPDX-License-Identifier: GPL-3.0-only
import { isolateHistory } from "@codemirror/commands";
import { syntaxTree } from "@codemirror/language";
import type { ChangeSpec, EditorState, TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { selectionTouchesCode } from "./code";

/** Paired delimiters of one parsed inline formatting run, excluding its visible text. */
interface InlineRun {
  readonly from: number;
  readonly to: number;
  readonly contentFrom: number;
  readonly contentTo: number;
  readonly openingTo: number;
  readonly closingFrom: number;
}

/** Inspect only parser-confirmed runs of the requested style. */
function inlineRuns(state: EditorState, nodeName: string, marker: string, from: number, to: number): InlineRun[] {
  const runs: InlineRun[] = [];
  syntaxTree(state).iterate({ from, to, enter(ref) {
    if (ref.name !== nodeName) { return; }
    const marks = ref.node.getChildren(nodeName === "Strikethrough" ? "StrikethroughMark" : "EmphasisMark");
    const first = marks[0];
    const last = marks[marks.length - 1];
    if (!first || !last || first === last || state.sliceDoc(first.from, first.to) !== marker ||
      state.sliceDoc(last.from, last.to) !== marker) { return; }
    runs.push({ from: ref.from, to: ref.to, contentFrom: first.to, contentTo: last.from,
      openingTo: first.to, closingFrom: last.from });
  } });
  return runs.sort((a, b) => a.from - b.from);
}

/** Toggle complete runs together when only whitespace separates them. */
function removeCompleteRuns(text: string, runs: readonly InlineRun[], from: number, to: number): ChangeSpec[] | undefined {
  let position = from;
  const changes: ChangeSpec[] = [];
  for (const run of runs) {
    if (run.from < position || run.to > to || text.slice(position, run.from).trim()) { continue; }
    changes.push({ from: run.from, to: run.openingTo }, { from: run.closingFrom, to: run.to });
    position = run.to;
  }
  return changes.length && !text.slice(position, to).trim() ? changes : undefined;
}

/** Wrap selected nonblank lines independently instead of spanning paragraphs. */
function formatSelectedLines(state: EditorState, from: number, to: number, marker: string): ChangeSpec[] | undefined {
  const changes: ChangeSpec[] = [];
  const first = state.doc.lineAt(from).number;
  const last = state.doc.lineAt(Math.max(from, to - 1)).number;
  for (let number = first; number <= last; number += 1) {
    const line = state.doc.line(number);
    // A line-level wrapper must never absorb a quote, heading, or list marker.
    // Leave mixed block selections untouched until a block-aware formatter exists.
    if (/^[ \t]*(?:>|#{1,6}[ \t]|(?:[-+*]|\d+[.)])[ \t])/.test(line.text)) { return; }
    const start = Math.max(from, line.from);
    const end = Math.min(to, line.to);
    const selected = state.sliceDoc(start, end);
    const leading = selected.match(/^\s*/u)?.[0].length ?? 0;
    const trailing = selected.match(/\s*$/u)?.[0].length ?? 0;
    if (start + leading >= end - trailing) { continue; }
    if (inlineRuns(state, inlineNodeName(marker), marker, start, end).length) { return; }
    changes.push({ from: start + leading, insert: marker }, { from: end - trailing, insert: marker });
  }
  return changes.length ? changes : undefined;
}

/** Describe a minimal formatting edit and its resulting selection. */
export function inlineFormat(state: EditorState, marker: string): TransactionSpec {
  let { from, to } = state.selection.main;
  const text = state.doc.toString();
  if (from === to) {
    const line = state.doc.lineAt(from);
    const before = text.slice(line.from, from).match(/[\p{L}\p{N}_]+$/u)?.[0] ?? "";
    const after = text.slice(from, line.to).match(/^[\p{L}\p{N}_]+/u)?.[0] ?? "";
    if (!before && !after) { return {}; }
    from -= before.length;
    to += after.length;
  }
  const size = marker.length;
  // One star in a bold delimiter is not an existing italic format.
  const expectedNode = inlineNodeName(marker);
  if (state.sliceDoc(from, to).includes("\n")) {
    const changes = formatSelectedLines(state, from, to, marker);
    return changes ? { changes, userEvent: "input.format" } : {};
  }
  // Spaces at the selection edge must remain outside inline delimiters.
  while (from < to && /\s/u.test(text[from] ?? "")) { from += 1; }
  while (to > from && /\s/u.test(text[to - 1] ?? "")) { to -= 1; }
  if (from === to) { return {}; }
  const runs = inlineRuns(state, expectedNode, marker, Math.max(0, from - 1), Math.min(text.length, to + 1));
  const complete = removeCompleteRuns(text, runs, from, to);
  if (complete) { return { changes: complete, userEvent: "input.format" }; }
  for (const run of runs) {
    if (run.contentFrom === from && to < run.contentTo) {
      // Removing a prefix keeps the remaining run valid; spaces belong between
      // the plain word and the new opener, never just inside the tildes.
      let start = to;
      while (start < run.contentTo && /\s/u.test(text[start] ?? "")) { start += 1; }
      return { changes: [{ from: run.from, to: run.openingTo }, { from: start, insert: marker }], userEvent: "input.format" };
    }
    if (run.contentFrom < from && to === run.contentTo) {
      let end = from;
      while (end > run.contentFrom && /\s/u.test(text[end - 1] ?? "")) { end -= 1; }
      return { changes: [{ from: end, insert: marker }, { from: run.closingFrom, to: run.to }], userEvent: "input.format" };
    }
    if (run.contentFrom <= from && from < run.contentTo && to > run.to) {
      return { changes: [{ from: run.closingFrom, to: run.to }, { from: to, insert: marker }], userEvent: "input.format" };
    }
  }
  let formatted = false;
  for (let node = syntaxTree(state).resolveInner(from, 1); node; node = node.parent!) {
    if (node.name === expectedNode && node.from <= from - size && node.to >= to + size) {
      formatted = true;
      break;
    }
  }
  if (formatted && from >= size && text.slice(from - size, from) === marker && text.slice(to, to + size) === marker) {
    return {
      changes: [{ from: from - size, to: from }, { from: to, to: to + size }],
      selection: { anchor: from - size, head: to - size },
      userEvent: "input.format",
    };
  }
  if (from >= size && text.slice(from - size, from) === marker) {
    // A selected word directly after an existing run extends that run. Writing
    // another opener here would create touching delimiters such as *rem**ida*.
    for (let node = syntaxTree(state).resolveInner(from - size, -1); node; node = node.parent!) {
      if (node.name !== expectedNode || node.to !== from || node.from >= from - size) { continue; }
      return {
        changes: [{ from: from - size, to: from }, { from: to, insert: marker }],
        selection: { anchor: from - size, head: to - size },
        userEvent: "input.format",
      };
    }
  }
  if (text.slice(to, to + size) === marker) {
    // Extend a parsed run to the left as well as to the right. Two touching
    // bold runs would expose four stars and make the next Delete ambiguous.
    for (let node = syntaxTree(state).resolveInner(to + size, 1); node; node = node.parent!) {
      if (node.name !== expectedNode || node.from !== to) { continue; }
      return {
        changes: [{ from, insert: marker }, { from: to, to: to + size }],
        selection: { anchor: from + size, head: to + size },
        userEvent: "input.format",
      };
    }
  }
  // Unsupported partial overlaps must leave the source intact, never create
  // touching delimiters that the parser would reinterpret as plain text.
  if (runs.some((run) => run.from < to && run.to > from)) { return {}; }
  // A new style immediately after a different run can turn the touching
  // delimiters into an ambiguous *** sequence. Keep the source intact.
  if (from > 0 && /[*_]/u.test(text[from - 1] ?? "")) {
    for (let node = syntaxTree(state).resolveInner(from - 1, -1); node; node = node.parent!) {
      if (["Emphasis", "StrongEmphasis"].includes(node.name) && node.to === from) { return {}; }
    }
  }
  const selected = text.slice(from, to);
  return {
    changes: { from, to, insert: `${marker}${selected}${marker}` },
    selection: { anchor: from + size, head: from + size + selected.length },
    userEvent: "input.format",
  };
}

/** Map supported source delimiters to their GFM parser node. */
function inlineNodeName(marker: string): string {
  if (marker === "~~") { return "Strikethrough"; }
  return marker === "**" ? "StrongEmphasis" : "Emphasis";
}

/** Apply supported inline formatting while preserving focus and shared history. */
export function formatInline(view: EditorView, marker: string): boolean {
  if (selectionTouchesCode(view.state)) { return false; }
  const edit = inlineFormat(view.state, marker);
  if (!edit.changes) { return true; }
  // Toolbar actions are separate undo steps regardless of browser/runner timing.
  view.dispatch({ ...edit, annotations: isolateHistory.of("full") });
  view.focus();
  return true;
}

/** Set the active line's heading level without rewriting the rest of the document. */
export function setHeading(view: EditorView, level: number): void {
  if (selectionTouchesCode(view.state)) { return; }
  if (!Number.isInteger(level) || level < 0 || level > 6) {
    throw new RangeError("Heading level must be between zero and six");
  }
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  // A style change converts the active block, so list and quote markers must
  // not become literal text inside the new heading.
  const quote = line.text.match(/^[ \t]*(?:>[ \t]*)+/)?.[0] ?? "";
  const leading = quote || line.text.match(/^[ \t]*/)?.[0] || "";
  const list = line.text.slice(leading.length).match(/^(?:[-+*]|\d+[.)])[ \t]+/)?.[0] ?? "";
  const task = list ? line.text.slice(leading.length + list.length).match(/^\[[ xX]\][ \t]+/)?.[0] ?? "" : "";
  const blockPrefix = list ? leading + list + task : quote || (level ? leading : "");
  const existing = line.text.slice(blockPrefix.length).match(/^#{1,6}[ \t]+/)?.[0] ?? "";
  const prefix = level ? `${"#".repeat(level)} ` : "";
  const following = line.number < view.state.doc.lines ? view.state.doc.line(line.number + 1) : undefined;
  let setext = false;
  if (!blockPrefix && following && /^[ \t]*(?:=+|-+)[ \t]*$/.test(following.text)) {
    syntaxTree(view.state).iterate({ from: line.from, to: line.to, enter(node) {
      if (/^SetextHeading[12]$/.test(node.name) && node.from <= line.from && node.to >= following.to) { setext = true; }
    } });
  }
  view.dispatch({
    changes: setext && following
      ? { from: line.from, to: following.to, insert: `${prefix}${line.text}` }
      : { from: line.from, to: line.from + blockPrefix.length + existing.length, insert: prefix },
    annotations: isolateHistory.of("full"),
    userEvent: "input.format",
  });
  view.focus();
}

/** Insert a standalone GFM thematic break after the current top-level block. */
export function insertHorizontalRule(view: EditorView): void {
  const state = view.state;
  if (state.readOnly) { return; }
  const position = state.selection.main.to;
  const line = state.doc.lineAt(position);
  let block = syntaxTree(state).resolveInner(position, -1);
  while (block.parent && block.parent.name !== "Document") { block = block.parent; }
  // A blank line between blocks is already a safe insertion point. A blank
  // line inside a list or quote belongs to that block and must not split it.
  const insideBlock = block.name !== "Document" && block.from <= position && position < block.to;
  let from: number;
  let insert: string;
  if (!line.text.trim() && !insideBlock) {
    from = line.from;
    insert = `${from === 0 ? "" : "\n"}---\n`;
  } else {
    const end = insideBlock ? block.to : line.to;
    from = state.doc.lineAt(Math.max(0, end - 1)).to;
    const after = state.doc.sliceString(from);
    insert = `\n\n---${after.startsWith("\n\n") ? "" : "\n"}`;
  }
  view.dispatch({
    changes: { from, insert },
    selection: { anchor: from + insert.length },
    annotations: isolateHistory.of("full"),
    userEvent: "input.format",
  });
  view.focus();
}

/** Select bullet or numbered format; a task converts to that list type first. */
export function toggleList(view: EditorView, ordered = false): void {
  if (selectionTouchesCode(view.state)) { return; }
  const state = view.state;
  const { from, to } = state.selection.main;
  const first = state.doc.lineAt(from);
  const last = to > from && state.doc.lineAt(to).from === to ? state.doc.lineAt(to - 1) : state.doc.lineAt(to);
  const lines = [];
  for (let number = first.number; number <= last.number; number += 1) {
    const line = state.doc.line(number);
    if (line.text.trim()) { lines.push(line); }
  }
  if (!lines.length) { lines.push(first); }
  const parts = lines.map((line) => {
    const prefix = line.text.match(/^[ \t]*(?:>[ \t]*)*/)?.[0] ?? "";
    const existing = line.text.slice(prefix.length).match(/^(?:[-+*]|\d+[.)])[ \t]+/)?.[0] ?? "";
    const task = line.text.slice(prefix.length + existing.length).match(/^\[[ xX]\](?:[ \t]+|$)/)?.[0] ?? "";
    return { line, prefix, existing, task };
  });
  const requested = ordered ? "1. " : "- ";
  const remove = parts.every(({ task, existing }) => !task && !!existing && (/^\d/.test(existing) === ordered));
  view.dispatch({
    changes: parts.map(({ line, prefix, existing, task }) => ({
      from: line.from + prefix.length, to: line.from + prefix.length + existing.length + task.length,
      insert: remove ? "" : requested,
    })),
    annotations: isolateHistory.of("full"),
    userEvent: "input.format",
  });
  view.focus();
}

/** Toggle task-list formatting on selected nonblank lines without rewriting adjacent lists. */
export function toggleTaskList(view: EditorView): void {
  if (selectionTouchesCode(view.state)) { return; }
  const state = view.state;
  const { from, to } = state.selection.main;
  const first = state.doc.lineAt(from);
  const last = to > from && state.doc.lineAt(to).from === to ? state.doc.lineAt(to - 1) : state.doc.lineAt(to);
  const lines = [];
  for (let number = first.number; number <= last.number; number += 1) {
    const line = state.doc.line(number);
    if (line.text.trim()) { lines.push(line); }
  }
  if (!lines.length) { lines.push(first); }
  const parts = lines.map((line) => {
    const prefix = line.text.match(/^[ \t]*(?:>[ \t]*)*/)?.[0] ?? "";
    const marker = line.text.slice(prefix.length).match(/^(?:[-+*]|\d+[.)])[ \t]+/)?.[0] ?? "";
    const task = marker ? line.text.slice(prefix.length + marker.length).match(/^\[[ xX]\](?:[ \t]+|$)/)?.[0] ?? "" : "";
    return { line, prefix, marker, task };
  });
  const remove = parts.every((part) => part.task);
  const changes: ChangeSpec[] = [];
  for (const { line, prefix, marker, task } of parts) {
    const position = line.from + prefix.length + marker.length;
    if (remove) { changes.push({ from: position, to: position + task.length, insert: "" }); }
    else if (!task) { changes.push({ from: position, to: position, insert: marker ? "[ ] " : "- [ ] " }); }
  }
  view.dispatch({ changes, annotations: isolateHistory.of("full"), userEvent: "input.format" });
  view.focus();
}

/** Count quote ancestors independently of optional whitespace between their markers. */
function quoteDepth(prefix: string): number { return prefix.split(">").length - 1; }

/** Parse a list marker after its quote ancestors, keeping list indentation separate. */
function quotedListItem(text: string): { depth: number; indent: number; width: number } | undefined {
  const match = /^((?:[ \t]*>[ \t]?)*)( *)(?:[-+*]|\d+[.)])[ \t]+/.exec(text);
  if (!match) { return; }
  const quote = match[1] ?? "";
  return { depth: quoteDepth(quote), indent: (match[2] ?? "").length, width: match[0].length - quote.length };
}

/** Move the active GFM list item and its nested lines one level without rewriting content. */
export function indentListItem(view: EditorView, deeper: boolean): boolean {
  if (view.state.readOnly) { return false; }
  if (selectionTouchesCode(view.state)) { return false; }
  const doc = view.state.doc;
  const line = doc.lineAt(view.state.selection.main.head);
  const item = quotedListItem(line.text);
  if (!item) { return false; }
  const { depth, indent: current } = item;
  let target = current;
  if (deeper) {
    // Only a sibling in the same quote can become this item's parent.
    for (let number = line.number - 1; number > 0; number -= 1) {
      const previous = quotedListItem(doc.line(number).text);
      if (!previous || previous.depth !== depth) { return false; }
      if (previous.indent > current) { continue; }
      target = previous.width;
      break;
    }
    if (target <= current) { return false; }
  } else {
    if (!current) { return false; }
    // Match the closest ancestor indentation; malformed pasted lists fall back by two.
    target = Math.max(0, current - 2);
    for (let number = line.number - 1; number > 0; number -= 1) {
      const previous = quotedListItem(doc.line(number).text);
      if (!previous || previous.depth !== depth) { break; }
      if (previous.indent < current) { target = previous.indent; break; }
    }
  }
  const delta = target - current;
  const changes: ChangeSpec[] = [];
  // Carry child items and continuation lines only inside the same quote.
  for (let number = line.number; number <= doc.lines; number += 1) {
    const child = doc.line(number);
    const prefix = /^((?:[ \t]*>[ \t]?)*)( *)/.exec(child.text);
    const childQuote = prefix?.[1] ?? "";
    const spaces = (prefix?.[2] ?? "").length;
    if (number > line.number && (!child.text.trim() || quoteDepth(childQuote) !== depth || spaces <= current)) { break; }
    const position = child.from + childQuote.length;
    if (delta > 0) { changes.push({ from: position, insert: " ".repeat(delta) }); }
    else { changes.push({ from: position, to: position + Math.min(spaces, -delta), insert: "" }); }
  }
  view.dispatch({ changes, annotations: isolateHistory.of("full"), userEvent: "input.indent" });
  view.focus();
  return true;
}

/** Change only the checkbox state at a parser-recognized GFM task marker. */
export function setTaskChecked(view: EditorView, from: number, checked: boolean): void {
  if (view.state.readOnly) { return; }
  const source = view.state.doc.sliceString(from, from + 3);
  if (!/^\[[ xX]\]$/.test(source)) { return; }
  view.dispatch({
    changes: { from: from + 1, to: from + 2, insert: checked ? "x" : " " },
    annotations: isolateHistory.of("full"),
    userEvent: "input.format",
  });
}

/** Toggle one quote level across the selected lines as a single undoable edit. */
export function toggleQuote(view: EditorView): void {
  if (selectionTouchesCode(view.state)) { return; }
  const state = view.state;
  const { from, to } = state.selection.main;
  const first = state.doc.lineAt(from);
  // A selection ending at the next line's start does not include that line.
  const last = to > from && state.doc.lineAt(to).from === to ? state.doc.lineAt(to - 1) : state.doc.lineAt(to);
  const lines = [];
  for (let number = first.number; number <= last.number; number += 1) { lines.push(state.doc.line(number)); }
  const allQuoted = lines.every((line) => lineIsQuoted(state, line.from));
  const changes: ChangeSpec[] = [];
  const before = first.number > 1 ? state.doc.line(first.number - 1) : undefined;
  const after = last.number < state.doc.lines ? state.doc.line(last.number + 1) : undefined;
  // Markdown lazily includes an unmarked line after a quote. A blank separator
  // is required when the user toggles only one side of that block boundary.
  // Removing the outer marker from a nested quote still leaves the selected
  // line in its parent quote, so a separator would break a valid quote block.
  const becomesPlain = lines.some((line) => !/^>[ \t]?>/.test(line.text.trimStart()));
  if (allQuoted && becomesPlain && before && lineIsQuoted(state, before.from)) {
    changes.push({ from: before.to, to: before.to, insert: "\n" });
  }
  for (const line of lines) {
    const indent = line.text.match(/^[ \t]*/)?.[0].length ?? 0;
    const position = line.from + indent;
    const mark = line.text.slice(indent).match(/^>[ \t]?/)?.[0] ?? "";
    if (allQuoted) { changes.push({ from: position, to: position + mark.length, insert: "" }); }
    else if (!mark) { changes.push({ from: position, to: position, insert: "> " }); }
  }
  if (!allQuoted && after && after.text.trim() && !/^[ \t]*>/.test(after.text)) {
    changes.push({ from: after.from, to: after.from, insert: "\n" });
  }
  view.dispatch({ changes, annotations: isolateHistory.of("full"), userEvent: "input.format" });
  view.focus();
}

/** A lazy continuation has no `>` marker but still belongs to its quote block. */
function lineIsQuoted(state: EditorState, from: number): boolean {
  for (let node = syntaxTree(state).resolveInner(from, 1); node; node = node.parent!) {
    if (node.name === "Blockquote") { return true; }
  }
  return false;
}

/** Source range and editable fields for an inline Markdown link. */
export interface LinkTarget {
  readonly from: number;
  readonly to: number;
  readonly label: string;
  readonly url: string;
  readonly reference?: true;
  readonly referenceUse?: { readonly key: string; readonly form: "full" | "collapsed" | "shortcut"; readonly urlFrom: number; readonly urlTo: number };
  readonly referenceDefinition?: true;
  readonly autolink?: "angle" | "bare";
}

/** Find an inline link around the selection, or prepare a new link from selected text. */
export function linkTarget(state: EditorState): LinkTarget {
  const { from, to } = state.selection.main;
  let reference: { from: number; to: number; definition: boolean; node: ReturnType<typeof syntaxTree>["topNode"] } | undefined;
  syntaxTree(state).iterate({ from: Math.max(0, from - 1), to: Math.min(state.doc.length, Math.max(from + 1, to)), enter(node) {
    if (node.name !== "LinkReference" && (node.name !== "Link" || node.node.getChild("URL"))) { return; }
    if (from === to ? node.from <= from && from < node.to : node.from < to && from < node.to) {
      reference = { from: node.from, to: node.to, definition: node.name === "LinkReference", node: node.node };
    }
  } });
  if (reference) {
    const { node, definition, ...range } = reference;
    if (definition) { return { ...range, label: state.sliceDoc(range.from, range.to), url: "", reference: true, referenceDefinition: true }; }
    const marks = node.getChildren("LinkMark");
    const label = marks.length >= 2 ? state.sliceDoc(marks[0]!.to, marks[1]!.from) : state.sliceDoc(range.from, range.to);
    const suffix = node.getChild("LinkLabel");
    const key = suffix && suffix.to - suffix.from > 2 ? state.sliceDoc(suffix.from + 1, suffix.to - 1) : label;
    const normalized = normalizeReferenceLabel(key);
    let url: { from: number; to: number; value: string } | undefined;
    syntaxTree(state).iterate({ enter(def) {
      if (url || def.name !== "LinkReference") { return; }
      const defined = def.node.getChild("LinkLabel");
      const destination = def.node.getChild("URL");
      if (!defined || !destination || normalizeReferenceLabel(state.sliceDoc(defined.from + 1, defined.to - 1)) !== normalized) { return; }
      url = { from: destination.from, to: destination.to, value: state.sliceDoc(destination.from, destination.to) };
    } });
    const form = !suffix ? "shortcut" : suffix.to - suffix.from === 2 ? "collapsed" : "full";
    return { ...range, label, url: url?.value ?? "", reference: true,
      ...(url ? { referenceUse: { key, form, urlFrom: url.from, urlTo: url.to } } : {}) };
  }
  for (let node = syntaxTree(state).resolveInner(from, 1); node; node = node.parent!) {
    if ((node.name === "Autolink" || (node.name === "URL" && node.parent?.name !== "Autolink" && node.parent?.name !== "Link" && node.parent?.name !== "Image")) && node.to >= to) {
      const url = node.name === "Autolink" ? node.getChild("URL") : node;
      if (url) {
        const value = state.doc.sliceString(url.from, url.to);
        return { from: node.from, to: node.to, label: value, url: value, autolink: node.name === "Autolink" ? "angle" : "bare" };
      }
    }
    if (node.name !== "Link" || node.to < to) { continue; }
    const parts = [];
    for (let child = node.firstChild; child; child = child.nextSibling) { parts.push(child); }
    const open = parts.find((part) => part.name === "LinkMark" && state.doc.sliceString(part.from, part.to) === "[");
    const close = parts.find((part) => part.name === "LinkMark" && state.doc.sliceString(part.from, part.to) === "]");
    const url = parts.find((part) => part.name === "URL");
    if (open && close && url) {
      return { from: node.from, to: node.to, label: state.doc.sliceString(open.to, close.from), url: state.doc.sliceString(url.from, url.to) };
    }
  }
  return { from, to, label: state.doc.sliceString(from, to) || "link text", url: "" };
}

function normalizeReferenceLabel(label: string): string {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Encode a user-entered destination while refusing active or malformed schemes. */
function linkDestination(value: string): string {
  const raw = value.trim();
  if (!raw || raw.startsWith("//") || /[\u0000-\u001f\u007f<>\\]/.test(raw) || /&(?:#|[a-z][a-z\d]+;)/i.test(raw)) {
    throw new Error("Enter a safe web, email, or relative link");
  }
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(raw)?.[1]?.toLowerCase();
  if (scheme && !["http", "https", "mailto"].includes(scheme)) {
    throw new Error("Only http, https, email, and relative links are supported");
  }
  if (scheme === "http" || scheme === "https") {
    try { new URL(raw); } catch { throw new Error("Enter a valid web address"); }
  }
  // Retain valid percent escapes when only a link label changes; malformed
  // percent signs remain escaped by encodeURI.
  return encodeURI(raw).replace(/%25([0-9a-f]{2})/gi, "%$1")
    .replace(/[()]/g, (character) => character === "(" ? "%28" : "%29");
}

/** Describe a validated inline-link edit for the document or an isolated cell draft. */
export function inlineLinkEdit(state: EditorState, target: LinkTarget, label: string, destination: string): TransactionSpec {
  if (target.reference) { throw new Error("Edit reference links directly in Markdown source"); }
  if (selectionTouchesCode(state)) { throw new Error("Leave the code block before adding a link"); }
  const text = label.trim();
  if (!text || /[\r\n]/.test(text)) { throw new Error("Link text must fit on one line"); }
  if (target.from < 0 || target.to > state.doc.length || target.from > target.to) {
    throw new RangeError("Link selection is no longer valid");
  }
  const url = linkDestination(destination);
  const safeLabel = text.replace(/[\\\[\]]/g, "\\$&");
  const retainAutolink = target.autolink && text === destination.trim() &&
    (target.autolink === "bare" ? /^https?:\/\/|^www\./i.test(url) : /^https?:\/\/|^mailto:|^[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(url));
  const inlineUrl = target.autolink === "angle" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url) ? `mailto:${url}` :
    target.autolink === "bare" && /^www\./i.test(url) ? `https://${url}` : url;
  const insert = retainAutolink ? target.autolink === "angle" ? `<${url}>` : url : `[${safeLabel}](${inlineUrl})`;
  return {
    changes: { from: target.from, to: target.to, insert },
    selection: { anchor: target.from + (retainAutolink && target.autolink === "bare" ? 0 : 1),
      head: target.from + (retainAutolink && target.autolink === "bare" ? 0 : 1) + (retainAutolink ? url.length : safeLabel.length) },
    annotations: isolateHistory.of("full"),
    userEvent: "input.format",
  };
}

/** Replace or create one inline link without changing unrelated Markdown. */
export function applyLink(view: EditorView, target: LinkTarget, label: string, destination: string): void {
  view.dispatch(inlineLinkEdit(view.state, target, label, destination));
  view.focus();
}

/** Edit one reference use and its shared destination without replacing the Markdown link form. */
export function applyReferenceLink(view: EditorView, target: LinkTarget, label: string, destination: string): void {
  const use = target.referenceUse;
  if (!use || !target.reference || target.referenceDefinition) { throw new Error("Select a defined reference link in Markdown source"); }
  const text = label.trim();
  if (!text || /[\r\n]/.test(text)) { throw new Error("Link text must fit on one line"); }
  const url = linkDestination(destination);
  const safeLabel = text.replace(/[\\\[\]]/g, "\\$&");
  const suffix = use.form === "full" || text !== target.label ? `[${use.key}]` : use.form === "collapsed" ? "[]" : "";
  const insert = `[${safeLabel}]${suffix}`;
  const changes = [
    { from: target.from, to: target.to, insert },
    { from: use.urlFrom, to: use.urlTo, insert: url },
  ].sort((a, b) => a.from - b.from);
  view.dispatch({ changes, annotations: isolateHistory.of("full"), userEvent: "input.format" });
  view.focus();
}
