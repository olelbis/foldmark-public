// SPDX-License-Identifier: GPL-3.0-only
import { EditorState, Prec, Transaction } from "@codemirror/state";
import type { ChangeSpec } from "@codemirror/state";
import { isolateHistory } from "@codemirror/commands";
import { insertNewlineContinueMarkupCommand } from "@codemirror/lang-markdown";
import { syntaxTree } from "@codemirror/language";
import { EditorView, keymap } from "@codemirror/view";
import { indentListItem } from "./commands";
import { selectionTouchesCode } from "./code";
import { visualFormatting } from "./visual";

const continueList = insertNewlineContinueMarkupCommand({ nonTightLists: false });

/** Keep a parsed rule separate when a Visual paste/drop fills its preceding blank line. */
export const preserveHorizontalRuleOnInsert = EditorState.transactionFilter.of((transaction) => {
  const event = transaction.annotation(Transaction.userEvent);
  if (!transaction.docChanged || !event || !/^(?:input\.paste|(?:move|copy|input)\.drop)$/.test(event)) { return transaction; }
  const separators: ChangeSpec[] = [];
  const seen = new Set<number>();
  transaction.changes.iterChanges((from, _to, _fromNew, _toNew, inserted) => {
    if (!inserted.length) { return; }
    const oldLine = transaction.startState.doc.lineAt(from);
    // Only a previously blank line immediately above a parsed rule is in scope.
    if (oldLine.text.trim() || oldLine.number >= transaction.startState.doc.lines) { return; }
    const rule = transaction.startState.doc.line(oldLine.number + 1);
    if (seen.has(rule.from) || !rule.text.trim()) { return; }
    let parsedRule = false;
    syntaxTree(transaction.startState).iterate({ from: rule.from, to: rule.to, enter(node) {
      if (node.name === "HorizontalRule" && node.from === rule.from && node.to === rule.to) { parsedRule = true; }
    } });
    if (!parsedRule) { return; }
    const mapped = transaction.changes.mapPos(rule.from, 1);
    const newRule = transaction.newDoc.lineAt(mapped);
    if (newRule.from !== mapped || newRule.text !== rule.text || newRule.number === 1 ||
      !transaction.newDoc.line(newRule.number - 1).text.trim()) { return; }
    seen.add(rule.from);
    separators.push({ from: newRule.from, insert: "\n" });
  });
  // Sequential changes share the paste/drop history event and map its selection.
  return separators.length ? [transaction, { changes: separators, sequential: true }] : transaction;
});

/** Remove an empty list item and its indentation when Visual Backspace clears it. */
export function clearEmptyListItem(view: EditorView): boolean {
  if (view.state.readOnly) { return false; }
  const selection = view.state.selection.main;
  const line = view.state.doc.lineAt(selection.head);
  const indentation = line.text.match(/^ */)?.[0].length ?? 0;
  const listMark = syntaxTree(view.state).resolveInner(line.from + indentation, 1);
  if (listMark.name === "FencedCode") { return false; }
  for (let node = listMark.parent; node; node = node.parent) {
    if (node.name === "FencedCode") { return false; }
  }
  const parsedList = ["ListMark", "Task"].includes(listMark.name);
  // A deeply indented empty task can be parsed as literal text. Its preceding
  // list item still identifies it as the empty continuation the user is deleting.
  const previous = line.number > 1 ? view.state.doc.line(line.number - 1).text : "";
  const previousIndent = previous.match(/^ */)?.[0].length ?? 0;
  const afterList = indentation > previousIndent && /^ *(?:[-+*]|\d+[.)])[ \t]+/.test(previous);
  if (!selection.empty || selection.head !== line.to || !(parsedList || afterList) ||
    !/^ *(?:[-+*]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]*)?$/.test(line.text)) { return false; }
  view.dispatch({
    changes: { from: line.from, to: line.to, insert: "" },
    selection: { anchor: line.from },
    annotations: isolateHistory.of("full"),
    userEvent: "input.delete",
  });
  return true;
}

/** Step back from a populated Visual task/list marker without joining neighboring blocks. */
export function backspaceBeforeListText(view: EditorView): boolean {
  if (view.state.readOnly || selectionTouchesCode(view.state)) { return false; }
  const selection = view.state.selection.main;
  if (!selection.empty) { return false; }
  const line = view.state.doc.lineAt(selection.head);
  const prefix = /^( *)([-+*]|\d+[.)])([ \t]+)(\[[ xX]\][ \t]+)?/.exec(line.text);
  if (!prefix || !line.text.slice(prefix[0].length).trim() ||
    selection.head < line.from || selection.head > line.from + prefix[0].length) { return false; }
  // A task first becomes a bullet. The next Backspace removes the bullet.
  // Keeping the line boundary prevents the previous quote/list from absorbing it.
  const task = prefix[4] ?? "";
  if (task) {
    const from = line.from + (prefix[1] ?? "").length + (prefix[2] ?? "").length + (prefix[3] ?? "").length;
    view.dispatch({
      changes: { from, to: from + task.length },
      selection: { anchor: from },
      annotations: isolateHistory.of("full"),
      userEvent: "input.delete",
    });
    return true;
  }
  const previous = line.number > 1 ? view.state.doc.line(line.number - 1) : undefined;
  const separator = previous?.text.trim() ? "\n" : "";
  view.dispatch({
    changes: { from: line.from, to: line.from + prefix[0].length, insert: separator },
    selection: { anchor: line.from + separator.length },
    annotations: isolateHistory.of("full"),
    userEvent: "input.delete",
  });
  return true;
}

/** Keep parent children together and exit an empty nested item with one Enter. */
export function compactListEnter(view: EditorView): boolean {
  if (view.state.readOnly) { return false; }
  const selection = view.state.selection.main;
  const line = view.state.doc.lineAt(selection.head);
  // CodeMirror outdents an empty nested item to a new parent-level marker. One
  // empty-item Enter should instead leave a plain line, as top-level lists do.
  const indentation = line.text.match(/^ +/)?.[0].length ?? 0;
  const listMark = syntaxTree(view.state).resolveInner(line.from + indentation, 1);
  const prefix = line.text.match(/^ *[-+*][ \t]+(?:\[[ xX]\][ \t]+)?/)?.[0];
  if (selection.empty && selection.head === line.to && listMark.name === "ListMark" && prefix && line.text.slice(prefix.length).trim()) {
    // Continuing a parent before its descendants would attach them to the new
    // empty sibling. Insert after the whole subtree instead.
    let lastChild = line.number;
    for (let number = line.number + 1; number <= view.state.doc.lines; number += 1) {
      const child = view.state.doc.line(number);
      if (!child.text.trim() || (child.text.match(/^ */)?.[0].length ?? 0) <= indentation) { break; }
      lastChild = number;
    }
    if (lastChild > line.number) {
      const position = view.state.doc.line(lastChild).to;
      const next = `\n${prefix.replace(/\[[xX]\]/, "[ ]")}`;
      view.dispatch({
        changes: { from: position, insert: next },
        selection: { anchor: position + next.length },
        annotations: isolateHistory.of("full"),
        userEvent: "input.type",
      });
      return true;
    }
  }
  if (indentation > 0 && clearEmptyListItem(view)) { return true; }
  return continueList(view);
}

/** Give Markdown source mode the same list-exit behavior as Visual mode. */
export function sourceListInput() {
  return Prec.highest(keymap.of([
    { key: "Enter", run: compactListEnter },
    { key: "Tab", run: (view) => indentListItem(view, true), shift: (view) => indentListItem(view, false) },
  ]));
}

/** Remove a parsed thematic break as one unit from the following Visual line. */
export function backspaceBeforeHorizontalRule(view: EditorView): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty) { return false; }
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  if (view.state.selection.main.head !== line.from || line.number < 2) { return false; }
  const previous = view.state.doc.line(line.number - 1);
  // One blank line after a rule is visual spacing, not a separate editable
  // character to delete before the rule itself. Skip at most that one line.
  const candidate = !previous.text.trim() && previous.number > 1
    ? view.state.doc.line(previous.number - 1) : previous;
  let parsedRule = false;
  syntaxTree(view.state).iterate({ from: candidate.from, to: candidate.to, enter(node) {
    if (node.name === "HorizontalRule" && node.from === candidate.from && node.to === candidate.to) { parsedRule = true; }
  } });
  if (!parsedRule) { return false; }
  view.dispatch({
    changes: { from: candidate.from, to: line.from },
    selection: { anchor: candidate.from },
    annotations: isolateHistory.of("full"),
    userEvent: "input.delete",
  });
  return true;
}

/** Keep required block separators and fence lines intact during Visual Backspace. */
export function backspaceAtBlockBoundary(view: EditorView): boolean {
  if (view.state.readOnly) { return false; }
  const selection = view.state.selection.main;
  if (!selection.empty) { return false; }
  const line = view.state.doc.lineAt(selection.head);
  if (isCodeFenceGap(view.state, selection.head)) { return true; }
  const previous = line.number > 1 ? view.state.doc.line(line.number - 1) : undefined;
  if (!previous) { return false; }
  if (selection.head === line.from && closingFenceAt(view.state, previous.to)) {
    // A plain line immediately below code is editable, but its Backspace must
    // not erase the newline and append its text to the hidden closing mark.
    return true;
  }
  const fence = /^ {0,3}(?:`{3,}|~{3,})/.exec(line.text)?.[0];
  if (fence && selection.head <= line.from + fence.length) {
    // At a closing fence, consume an empty code line first. Never delete the
    // fence punctuation itself, which would reinterpret every following block.
    for (let node = syntaxTree(view.state).resolveInner(line.from, 1); node; node = node.parent!) {
      if (node.name !== "FencedCode") { continue; }
      const marks = node.getChildren("CodeMark");
      if (marks.length >= 2 && marks[marks.length - 1]!.from >= line.from &&
        marks[marks.length - 1]!.from <= line.to && !previous.text.trim()) {
        view.dispatch({
          changes: { from: previous.to, to: line.from },
          selection: { anchor: previous.to },
          annotations: isolateHistory.of("full"),
          userEvent: "input.delete",
        });
      }
      break;
    }
    return true;
  }
  if (selection.head !== line.from || !line.text.trim() || previous.text.trim() || line.number < 3) { return false; }
  const beforeSeparator = view.state.doc.line(line.number - 2).text;
  // Removing this blank line would make plain text a lazy continuation of a
  // quote or list, changing its formatting without changing its visible text.
  return /^\s*(?:>|[-+*][ \t]+|\d+[.)][ \t]+)/.test(beforeSeparator);
}

/** Return the closing fence line when the caret touches its hidden marker. */
function closingFenceAt(state: EditorState, position: number) {
  const line = state.doc.lineAt(position);
  for (const bias of [1, -1] as const) {
    for (let node = syntaxTree(state).resolveInner(position, bias); node; node = node.parent!) {
      if (node.name !== "FencedCode") { continue; }
      const marks = node.getChildren("CodeMark");
      const last = marks[marks.length - 1];
      if (marks.length >= 2 && last && last.from >= line.from && last.to <= line.to &&
        position >= last.from && position <= last.to) { return line; }
    }
  }
  return undefined;
}

/** Typing on a hidden closing mark starts a paragraph after code instead. */
export function typeAfterClosingFence(view: EditorView, text: string): boolean {
  const selection = view.state.selection.main;
  if (view.state.readOnly || !selection.empty || !text) { return false; }
  const line = closingFenceAt(view.state, selection.head);
  if (!line) { return false; }
  let next = line.number + 1;
  while (next <= view.state.doc.lines && !view.state.doc.line(next).text.trim()) { next += 1; }
  if (next <= view.state.doc.lines && neighboringFences(view.state, line.number, next)) { return true; }
  const insert = `\n${text}`;
  view.dispatch({
    changes: { from: line.to, insert },
    selection: { anchor: line.to + insert.length },
    annotations: isolateHistory.of("full"),
    userEvent: "input.type",
  });
  return true;
}

/** A blank source line between two complete fences is a Visual-only spacer. */
export function isCodeFenceGap(state: EditorState, position: number): boolean {
  const line = state.doc.lineAt(position);
  if (line.text.trim()) { return false; }
  let before = line.number - 1;
  let after = line.number + 1;
  while (before > 0 && !state.doc.line(before).text.trim()) { before -= 1; }
  while (after <= state.doc.lines && !state.doc.line(after).text.trim()) { after += 1; }
  return before > 0 && after <= state.doc.lines && neighboringFences(state, before, after);
}

/** Check actual parsed closing/opening marks, so fence-like text is not mistaken for a block. */
function neighboringFences(state: EditorState, closingLine: number, openingLine: number): boolean {
  let closes = false;
  let opens = false;
  syntaxTree(state).iterate({ enter(node) {
    if (node.name !== "FencedCode") { return; }
    const marks = node.node.getChildren("CodeMark");
    if (marks.length < 2) { return; }
    closes ||= state.doc.lineAt(marks[marks.length - 1]!.from).number === closingLine;
    opens ||= state.doc.lineAt(marks[0]!.from).number === openingLine;
  } });
  return closes && opens;
}

/** Put an empty line outside a fence when Enter is pressed on its hidden marker. */
export function enterAtFenceBoundary(view: EditorView): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty) { return false; }
  const cursor = view.state.selection.main.head;
  if (isCodeFenceGap(view.state, cursor)) { return true; }
  for (const bias of [1, -1] as const) {
    for (let node = syntaxTree(view.state).resolveInner(cursor, bias); node; node = node.parent!) {
      if (node.name !== "FencedCode") { continue; }
      const marks = node.getChildren("CodeMark");
      if (marks.length < 2) { return false; }
      const first = marks[0]!;
      const last = marks[marks.length - 1]!;
      const opening = cursor >= first.from && cursor <= first.to;
      const closing = cursor >= last.from && cursor <= last.to;
      if (!opening && !closing) { return false; }
      const line = view.state.doc.lineAt(opening ? first.from : last.from);
      // Adjacent code panels already have a visual gap. Enter must not create
      // an editable source line between them, with or without blank lines.
      if (closing && line.number < view.state.doc.lines) {
        let next = line.number + 1;
        while (next <= view.state.doc.lines && !view.state.doc.line(next).text.trim()) { next += 1; }
        if (next <= view.state.doc.lines && neighboringFences(view.state, line.number, next)) { return true; }
      }
      if (opening && line.number > 1) {
        let previous = line.number - 1;
        while (previous > 0 && !view.state.doc.line(previous).text.trim()) { previous -= 1; }
        if (previous > 0 && neighboringFences(view.state, previous, line.number)) { return true; }
      }
      const position = opening ? view.state.doc.lineAt(first.from).from : view.state.doc.lineAt(last.from).to;
      view.dispatch({
        changes: { from: position, insert: "\n" },
        selection: { anchor: position + (closing ? 1 : 0) },
        annotations: isolateHistory.of("full"),
        userEvent: "input.type",
      });
      return true;
    }
  }
  return false;
}

/** Insert before a quote/list when its visible text starts after hidden markup. */
export function enterBeforeBlockText(view: EditorView): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty || selectionTouchesCode(view.state)) { return false; }
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  if (!/^[ \t]*(?:>|[-+*][ \t]|\d+[.)][ \t])/.test(line.text)) { return false; }
  const projection = view.state.field(visualFormatting, false);
  if (!projection) { return false; }
  let visibleStart = line.from;
  // Editing semantics use the complete syntax map even when the active inline
  // delimiters are temporarily shown by the reveal prototype.
  projection.base.hidden.between(line.from, line.to, (from, to) => {
    if (from <= visibleStart && to > visibleStart) { visibleStart = to; }
  });
  if (visibleStart === line.from || view.state.selection.main.head > visibleStart ||
    !view.state.doc.sliceString(visibleStart, line.to).trim()) { return false; }
  view.dispatch({
    changes: { from: line.from, insert: "\n" },
    selection: { anchor: line.from },
    annotations: isolateHistory.of("full"),
    userEvent: "input.type",
  });
  return true;
}

/** Join adjacent quoted lines without inserting the second source prefix. */
export function deleteJoinQuotedLine(view: EditorView): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty) { return false; }
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  if (view.state.selection.main.head !== line.to || line.number >= view.state.doc.lines ||
    !/^[ \t]*>/.test(line.text)) { return false; }
  const next = view.state.doc.line(line.number + 1);
  const prefix = /^(?:[ \t]*>[ \t]?)+/.exec(next.text)?.[0];
  if (!prefix) { return false; }
  view.dispatch({ changes: { from: line.to, to: next.from + prefix.length, insert: " " },
    selection: { anchor: line.to + 1 }, userEvent: "delete.forward" });
  return true;
}

/** Return the first editable position after a parsed block's source marker. */
export function blockTextStart(state: EditorState, position: number): number | undefined {
  const line = state.doc.lineAt(position);
  for (let node = syntaxTree(state).resolveInner(line.from, 1); node; node = node.parent!) {
    if (node.name === "FencedCode" || node.name === "CodeBlock") { return; }
  }
  let prefix = /^(?:[ \t]*>[ \t]?)+/.exec(line.text)?.[0].length ?? 0;
  const rest = line.text.slice(prefix);
  prefix += /^(?:#{1,6}[ \t]+|(?:[-+*]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)/.exec(rest)?.[0].length ?? 0;
  return prefix ? line.from + prefix : undefined;
}

/** Keep cursor-only navigation outside hidden block prefixes. */
export const protectBlockCaret = EditorState.transactionFilter.of((transaction) => {
  if (transaction.docChanged || !transaction.newSelection.main.empty) { return transaction; }
  const position = transaction.newSelection.main.head;
  const start = blockTextStart(transaction.startState, position);
  return start !== undefined && position < start
    ? [transaction, { selection: { anchor: start }, sequential: true }] : transaction;
});

