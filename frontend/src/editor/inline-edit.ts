// SPDX-License-Identifier: GPL-3.0-only
import { EditorState, findClusterBreak } from "@codemirror/state";
import type { TransactionSpec } from "@codemirror/state";
import { isolateHistory } from "@codemirror/commands";
import { syntaxTree } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { normalizeSource } from "./source";
import { selectionTouchesCode } from "./code";
import { visualFormatting, visualRevealMode } from "./visual";
import { boundaryInlineRun, inlineRunAt as inlineEdges, inlineRunsAt } from "./inline-runs";
import { blockTextStart, isCodeFenceGap, typeAfterClosingFence } from "./block-edit";

/** Locate a parsed two-character escape at a Visual edit boundary. */
function escapeAt(state: EditorState, position: number): { from: number; to: number } | undefined {
  let found: { from: number; to: number } | undefined;
  syntaxTree(state).iterate({
    from: Math.max(0, position - 2), to: Math.min(state.doc.length, position + 2),
    enter(node) {
      if (node.name === "Escape" && node.to === node.from + 2 &&
        state.sliceDoc(node.from, node.from + 1) === "\\" && position >= node.from && position <= node.to) {
        found = { from: node.from, to: node.to };
      }
    },
  });
  return found;
}

/** Delete the visible escaped character together with its source backslash. */
export function deleteEscape(view: EditorView, forward: boolean): boolean {
  if (view.state.readOnly) { return false; }
  const selection = view.state.selection.main;
  if (!selection.empty) { return false; }
  const escape = escapeAt(view.state, selection.head);
  if (!escape || (forward ? selection.head !== escape.from && selection.head !== escape.from + 1 :
    selection.head !== escape.to && selection.head !== escape.from + 1)) { return false; }
  view.dispatch({ changes: escape, selection: { anchor: escape.from }, userEvent: forward ? "delete.forward" : "delete.backward" });
  return true;
}

/** Unwrap a complete inline run when Backspace meets its hidden opening marker. */
export function backspaceBeforeInlineFormat(view: EditorView): boolean {
  if (view.state.readOnly || selectionTouchesCode(view.state)) { return false; }
  const selection = view.state.selection.main;
  if (!selection.empty) { return false; }
  const position = selection.head;
  let finalCharacterRun: { from: number; to: number } | undefined;
  for (const bias of [1, -1] as const) {
    for (let node = syntaxTree(view.state).resolveInner(position, bias); node; node = node.parent!) {
      if (!["Link", "StrongEmphasis", "Emphasis", "Strikethrough", "InlineCode"].includes(node.name)) { continue; }
      if (node.name === "Link" && !node.getChild("URL")) { continue; }
      if (position === node.to && ["StrongEmphasis", "Emphasis", "Strikethrough"].includes(node.name)) {
        // At touching runs the revealed closing marks may be the DOM caret
        // position. Walk the full hidden projection back to the last visible
        // grapheme instead of letting default Backspace erase one delimiter.
        const hidden = view.state.field(visualFormatting, false)?.base.hidden;
        if (hidden) {
          let end = position;
          for (;;) {
            let preceding = end;
            hidden.between(node.from, end, (from, to) => { if (to === end) { preceding = from; } });
            if (preceding === end) { break; }
            end = preceding;
          }
          let firstVisible = node.from;
          for (;;) {
            let next = firstVisible;
            hidden.between(firstVisible, end, (from, to) => { if (from === firstVisible) { next = to; } });
            if (next === firstVisible) { break; }
            firstVisible = next;
          }
          if (end > firstVisible) {
            const content = view.state.sliceDoc(firstVisible, end);
            const from = firstVisible + findClusterBreak(content, content.length, false);
            const whole = from === firstVisible;
            view.dispatch({
              changes: whole ? { from: node.from, to: node.to } : { from, to: end },
              selection: { anchor: whole ? node.from : from },
              annotations: isolateHistory.of("full"),
              userEvent: "input.delete",
            });
            return true;
          }
        }
      }
      const markName = node.name === "Link" ? "LinkMark" : node.name === "InlineCode" ? "CodeMark" : node.name === "Strikethrough" ? "StrikethroughMark" : "EmphasisMark";
      const marks = node.getChildren(markName);
      const first = marks[0];
      const last = node.name === "Link" ? marks.find((mark) => view.state.sliceDoc(mark.from, mark.to) === "]") : marks[marks.length - 1];
      if (!first || !last || first === last) { continue; }
      const content = view.state.sliceDoc(first.to, last.from);
      if (position === last.from && content && findClusterBreak(content, content.length, false) === 0) {
        // Deleting the final visible grapheme must also remove its now-empty
        // delimiters. Prefer an outer *** run over its nested ** child.
        let run = node;
        for (let outer = run.parent; outer && ["Emphasis", "StrongEmphasis"].includes(outer.name); outer = outer.parent) {
          const outerMarks = outer.getChildren("EmphasisMark");
          if (outerMarks[0]?.to !== run.from || outerMarks[outerMarks.length - 1]?.from !== run.to) { break; }
          run = outer;
        }
        if (!finalCharacterRun || run.to - run.from > finalCharacterRun.to - finalCharacterRun.from) {
          finalCharacterRun = { from: run.from, to: run.to };
        }
        continue;
      }
      if (position !== first.to) { continue; }
      const line = view.state.doc.lineAt(node.from);
      const preceding = boundaryInlineRun(view.state, line.from, node.from, "end");
      if (preceding) {
        // Adjacent runs have no visible gap. Backspace at the next run's hidden
        // opener must consume the prior visible grapheme, not unwrap this run.
        const lastStart = findClusterBreak(preceding.content, preceding.content.length, false);
        const wholeRun = lastStart === 0;
        const from = wholeRun ? preceding.from : preceding.contentFrom + lastStart;
        const to = wholeRun ? node.from : preceding.contentTo;
        view.dispatch({
          changes: { from, to },
          selection: { anchor: from },
          annotations: isolateHistory.of("full"),
          userEvent: "input.delete",
        });
        return true;
      }
      view.dispatch({
        changes: [{ from: node.from, to: first.to }, { from: last.from, to: node.to }],
        selection: { anchor: node.from },
        annotations: isolateHistory.of("full"),
        userEvent: "input.delete",
      });
      return true;
    }
  }
  if (finalCharacterRun) {
    view.dispatch({
      changes: finalCharacterRun,
      selection: { anchor: finalCharacterRun.from },
      annotations: isolateHistory.of("full"),
      userEvent: "input.delete",
    });
    return true;
  }
  return false;
}

/** Join adjacent quote lines at the visible text edge without deleting inline delimiters. */
export function backspaceJoinQuotedLine(view: EditorView): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty || selectionTouchesCode(view.state)) { return false; }
  const cursor = view.state.selection.main.head;
  const line = view.state.doc.lineAt(cursor);
  if (line.number === 1) { return false; }
  const previous = view.state.doc.line(line.number - 1);
  const quotePrefix = /^(?:[ \t]*>[ \t]?)+/.exec(line.text)?.[0];
  if (!quotePrefix || !previous.text.startsWith(quotePrefix)) { return false; }
  const previousBody = previous.text.slice(quotePrefix.length);
  const currentBody = line.text.slice(quotePrefix.length);
  const bodyStart = previous.from + quotePrefix.length;
  const previousRun = boundaryInlineRun(view.state, bodyStart, previous.to, "end");
  const currentRun = boundaryInlineRun(view.state, line.from + quotePrefix.length, line.to, "start");
  const visibleStart = line.from + quotePrefix.length + (currentRun?.opener.length ?? 0);
  // A previous join leaves the caret just after the leading run's hidden
  // closer. Another Backspace must join compatible runs, never delete markup.
  const afterRun = !!(currentRun && cursor === line.from + quotePrefix.length + currentRun.source.length);
  const matchingRuns = !!(previousRun && currentRun &&
    previousRun.identity === currentRun.identity);
  if (!previousBody.trim() || cursor < line.from || (cursor > visibleStart && !afterRun)) { return false; }
  if (previousRun?.closer === "*" && currentRun?.opener === "***") {
    view.dispatch({ changes: { from: previous.to, to: line.from + quotePrefix.length + currentRun.source.length,
      insert: ` ${currentRun.source}` },
    selection: { anchor: previous.to }, annotations: isolateHistory.of("full"), userEvent: "input.delete" });
    return true;
  }
  if (matchingRuns) {
    const joined = `${previousBody.slice(0, previousRun!.from - bodyStart)}${previousRun!.opener}${previousRun!.content}${currentRun!.content}${previousRun!.closer}${currentBody.slice(currentRun!.source.length)}`;
    view.dispatch({
      changes: { from: previous.from + quotePrefix.length, to: line.to, insert: joined },
      selection: { anchor: previousRun!.contentTo },
      annotations: isolateHistory.of("full"),
      userEvent: "input.delete",
    });
    return true;
  }
  if (afterRun && previousRun) {
    // Different inline styles stay as two complete adjacent runs. Put the
    // caret before the previous run's hidden closer so the next Backspace
    // deletes visible content instead of punctuation.
    view.dispatch({
      changes: { from: previous.to, to: line.from + quotePrefix.length },
      selection: { anchor: previousRun.contentTo },
      annotations: isolateHistory.of("full"),
      userEvent: "input.delete",
    });
    return true;
  }
  if (afterRun) { return true; }
  // A join after a formatted run leaves the caret at that run's visible end.
  // The next Backspace deletes its last letter, even when another quote line
  // precedes it; it must not jump over the hidden closer and join that line.
  const caret = previousRun
    ? previousRun.contentTo
    : previous.to;
  view.dispatch({
    changes: { from: previous.to, to: line.from + quotePrefix.length },
    selection: { anchor: caret },
    annotations: isolateHistory.of("full"),
    userEvent: "input.delete",
  });
  return true;
}

/** Coalesce matching parsed runs when Backspace or Delete joins plain lines. */
function joinFormattedLines(view: EditorView, forward: boolean): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty || selectionTouchesCode(view.state)) { return false; }
  const cursor = view.state.selection.main.head;
  const active = view.state.doc.lineAt(cursor);
  if (forward ? active.number === view.state.doc.lines || cursor !== active.to : active.number === 1) { return false; }
  const line = forward ? view.state.doc.line(active.number + 1) : active;
  const previous = forward ? active : view.state.doc.line(active.number - 1);
  if (/^(?:[ \t]*>|[ \t]*(?:[-+*]|\d+[.)])[ \t])/.test(line.text)) { return false; }
  const left = boundaryInlineRun(view.state, previous.from, previous.to, "end");
  const right = boundaryInlineRun(view.state, line.from, line.to, "start");
  if (!left || !right || left.identity !== right.identity ||
    (!forward && (cursor < line.from || cursor > right.contentFrom))) { return false; }
  const merged = `${left.opener}${left.content}${right.content}${left.closer}`;
  view.dispatch({
    changes: { from: left.from, to: right.to, insert: merged },
    selection: { anchor: left.contentTo },
    annotations: isolateHistory.of("full"),
    userEvent: "input.delete",
  });
  return true;
}

/** Backspace across a plain line break joins matching styles into one run. */
export function backspaceJoinFormattedLines(view: EditorView): boolean { return joinFormattedLines(view, false); }

/** Delete across a plain line break joins matching styles into one run. */
export function deleteJoinFormattedLines(view: EditorView): boolean { return joinFormattedLines(view, true); }

/** Split a complete inline run without leaving its delimiters across lines. */
export function enterWithinFormattedRun(view: EditorView): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty || selectionTouchesCode(view.state)) { return false; }
  const cursor = view.state.selection.main.head;
  const line = view.state.doc.lineAt(cursor);
  const quotePrefix = /^(?:[ \t]*>[ \t]?)+/.exec(line.text)?.[0] ?? "";
  const afterQuote = line.text.slice(quotePrefix.length);
  const list = /^([ \t]*)([-+*]|\d+[.)])([ \t]+)(\[[ xX]\][ \t]+)?/.exec(afterQuote);
  // The formatting split handles Enter before CodeMirror's list continuation.
  // Advance ordered markers here as that command would, while keeping the
  // original bullet and resetting a completed task on the next line.
  const listMarker = list?.[2] ?? "";
  const nextMarker = /^\d+[.)]$/.test(listMarker)
    ? `${Number(listMarker.slice(0, -1)) + 1}${listMarker.at(-1)}` : listMarker;
  const continuation = quotePrefix + (list
    ? `${list[1]}${nextMarker}${list[3]}${(list[4] ?? "").replace(/\[[xX]\]/u, "[ ]")}` : "");
  const markers: string[] = [];
  let from = cursor;
  let to = cursor;
  for (let node = syntaxTree(view.state).resolveInner(cursor, -1); node; node = node.parent!) {
    if (!["Emphasis", "StrongEmphasis", "Strikethrough"].includes(node.name) || view.state.doc.lineAt(node.from).number !== line.number ||
      view.state.doc.lineAt(node.to).number !== line.number) { continue; }
    const marks = node.getChildren(node.name === "Strikethrough" ? "StrikethroughMark" : "EmphasisMark");
    const first = marks[0];
    const last = marks[marks.length - 1];
    if (!first || !last) { continue; }
    // Let the boundary handlers move a caret at a nested opener or closer.
    // Splitting only the outer * of ***word*** would strand its inner **.
    if (cursor <= first.to || cursor >= last.from) { return false; }
    const marker = view.state.sliceDoc(first.from, first.to);
    if (marker !== view.state.sliceDoc(last.from, last.to) || !["*", "_", "**", "__", "~~"].includes(marker)) { continue; }
    if (!markers.length) {
      const left = view.state.sliceDoc(first.to, cursor);
      const right = view.state.sliceDoc(cursor, last.from);
      const trailing = /[ \t]+$/u.exec(left)?.[0].length ?? 0;
      const leading = /^[ \t]+/u.exec(right)?.[0].length ?? 0;
      if (!left.slice(0, left.length - trailing) || !right.slice(leading)) { return false; }
      from -= trailing;
      to += leading;
    }
    markers.push(marker);
  }
  if (!markers.length) { return false; }
  // Close inner styles first and reopen outer styles first. A combined ***
  // run must produce complete runs on both lines, not strand the outer star.
  const insert = `${markers.join("")}\n${continuation}${[...markers].reverse().join("")}`;
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
    annotations: isolateHistory.of("full"),
    userEvent: "input.type",
  });
  return true;
}

/** Retain the older focused entry point for quote-specific regressions. */
export const enterWithinQuotedItalic = enterWithinFormattedRun;

/** Move boundary whitespace outside hidden inline syntax during visual typing. */
export function boundaryInput(state: EditorState, from: number, to: number, text: string): TransactionSpec | undefined {
  text = normalizeSource(text);
  if (!text || (text.includes("\n") && text.trim())) { return; }
  let left = from;
  let right = to;
  const leading = text.match(/^\s+/u)?.[0] ?? "";
  const trailing = text.match(/\s+$/u)?.[0] ?? "";
  if (!leading && !trailing) { return; }
  let opening = "";
  let closing = "";
  // Inline code permits whitespace; emphasis, strikethrough and link tails do not.
  for (const run of inlineRunsAt(state, from)) {
    if (run.kind === "code" || run.to < to) { continue; }
    if (leading && left === run.contentFrom) {
      opening = state.sliceDoc(run.from, run.contentFrom) + opening;
      left = run.from;
    }
    if (trailing && right === run.closerFrom) {
      closing += state.sliceDoc(run.closerFrom, run.to);
      right = run.to;
    }
  }
  if (left === from && right === to) { return; }
  // Whitespace-only insertion belongs wholly outside the closest formatted edge.
  if (!text.trim()) {
    if (left !== from && from === to) {
      return { changes: { from: left, insert: text }, selection: { anchor: left + text.length }, userEvent: "input.type" };
    }
    if (right !== to && from === to) {
      return { changes: { from: right, insert: text }, selection: { anchor: right + text.length }, userEvent: "input.type" };
    }
    // Replacing an entire run by spaces must remove its empty paired delimiters.
    if (left !== from && right !== to) {
      return { changes: { from: left, to: right, insert: text }, selection: { anchor: left + text.length }, userEvent: "input.type" };
    }
  }
  const before = opening ? leading : "";
  const after = closing ? trailing : "";
  const body = text.slice(before.length, after ? text.length - after.length : text.length);
  const replacement = before + opening + body + closing + after;
  return { changes: { from: left, to: right, insert: replacement }, selection: { anchor: left + before.length + opening.length + body.length + closing.length + after.length }, userEvent: "input.type" };
}

/** Move Enter out of a revealed inline delimiter instead of splitting it. */
export function enterAtInlineDelimiter(view: EditorView): boolean {
  if (view.state.readOnly || !view.state.selection.main.empty) { return false; }
  const cursor = view.state.selection.main.head;
  const run = inlineEdges(view.state, cursor);
  if (!run) { return false; }
  const opening = cursor > run.from && cursor < run.contentFrom;
  const closing = cursor > run.closerFrom && cursor < run.to;
  if (!opening && !closing) { return false; }
  const position = opening ? run.from : run.to;
  view.dispatch({ changes: { from: position, insert: "\n" },
    selection: { anchor: position + (opening ? 0 : 1) },
    annotations: isolateHistory.of("full"), userEvent: "input.type" });
  return true;
}

/** Keep a closing delimiter intact when a Visual selection crosses it. */
export function replaceAcrossInlineCloser(state: EditorState, from: number, to: number, text: string): TransactionSpec | undefined {
  if (from === to) { return; }
  const run = inlineEdges(state, from);
  if (!run || from <= run.contentFrom || from >= run.contentTo || to <= run.closerFrom) { return; }
  const changes = [{ from, to: run.contentTo, insert: text }];
  if (to > run.closerTo) { changes.push({ from: run.closerTo, to, insert: "" }); }
  return { changes, selection: { anchor: from + text.length }, annotations: isolateHistory.of("full"), userEvent: "input.type" };
}

/** Delete the next or previous visible grapheme across a source-only closer. */
export function deleteAcrossInlineCloser(view: EditorView, forward: boolean): boolean {
  if (view.state.readOnly) { return false; }
  const selection = view.state.selection.main;
  if (!selection.empty) {
    const edit = replaceAcrossInlineCloser(view.state, selection.from, selection.to, "");
    if (!edit) { return false; }
    view.dispatch({ ...edit, userEvent: "delete.selection" });
    return true;
  }
  const separator = forward ? selection.head : selection.head - 1;
  if (separator >= 0 && /^[ \t]$/.test(view.state.sliceDoc(separator, separator + 1))) {
    const left = inlineEdges(view.state, separator - 1);
    const right = inlineEdges(view.state, separator + 2);
    if (left?.to === separator && right?.from === separator + 1) {
      const leftMarker = view.state.sliceDoc(left.from, left.contentFrom);
      const rightMarker = view.state.sliceDoc(right.from, right.contentFrom);
      if (leftMarker === rightMarker && view.state.sliceDoc(left.closerFrom, left.to) ===
        view.state.sliceDoc(right.closerFrom, right.to)) {
        view.dispatch({ changes: { from: left.closerFrom, to: right.contentFrom },
          selection: { anchor: left.closerFrom }, userEvent: forward ? "delete.forward" : "delete.backward" });
        return true;
      }
    }
  }
  const target = forward ? selection.head : selection.head - 1;
  if (!forward && target >= 0) {
    let outer: { from: number; to: number } | undefined;
    for (let node = syntaxTree(view.state).resolveInner(target, 1); node; node = node.parent!) {
      if (["Emphasis", "StrongEmphasis"].includes(node.name)) { outer = { from: node.from, to: node.to }; }
    }
    if (outer) {
      const opener = view.state.sliceDoc(outer.from, target);
      const gap = view.state.sliceDoc(selection.head, outer.to).match(/^\s+/u)?.[0] ?? "";
      if (gap && /^[*_]+$/u.test(opener)) {
        view.dispatch({ changes: { from: outer.from, to: selection.head + gap.length, insert: `${gap}${opener}` },
          selection: { anchor: outer.from + gap.length + opener.length }, userEvent: "delete.backward" });
        return true;
      }
    }
  }
  if (forward && target >= 0) {
    let outer: { from: number; to: number } | undefined;
    for (let node = syntaxTree(view.state).resolveInner(target, 1); node; node = node.parent!) {
      if (["Emphasis", "StrongEmphasis"].includes(node.name)) { outer = { from: node.from, to: node.to }; }
    }
    if (outer) {
      const hidden = view.state.field(visualFormatting, false)?.base.hidden;
      let visible = "";
      let cursor = outer.from;
      let targetHidden = false;
      hidden?.between(outer.from, outer.to, (from, to) => {
        if (target >= from && target < to) { targetHidden = true; }
        visible += view.state.sliceDoc(cursor, from);
        cursor = to;
      });
      visible += view.state.sliceDoc(cursor, outer.to);
      if (!targetHidden && [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(visible)].length === 1) {
        view.dispatch({ changes: { from: outer.from, to: outer.to },
          selection: { anchor: outer.from }, userEvent: "delete.forward" });
        return true;
      }
    }
  }
  if (target >= 0 && view.state.facet(visualRevealMode)) {
    for (let node = syntaxTree(view.state).resolveInner(target, 1); node; node = node.parent!) {
      if (node.name === "EmphasisMark" && target > node.from && target < node.to) {
        if (forward || selection.head < node.to) { return true; }
        for (let parent = node.parent; parent; parent = parent.parent) {
          if (["Emphasis", "StrongEmphasis"].includes(parent.name) && parent.to > selection.head) { return true; }
        }
      }
    }
  }
  const run = inlineEdges(view.state, selection.head);
  if (!run) { return false; }
  // The next handler removes a sole visible grapheme together with every
  // enclosing delimiter. Doing it here would remove only an inner ** run
  // from ***r*** and leave orphan stars beside the following styled run.
  if (!forward && selection.head === run.closerFrom &&
    findClusterBreak(view.state.sliceDoc(run.contentFrom, run.contentTo), run.contentTo - run.contentFrom, false) === 0) {
    return false;
  }
  // In the reveal model a nested closer may be visible under the caret.
  // Editing one star of a ** or *** group would unbalance the whole run;
  // source-level delimiter editing remains available in Markdown mode.
  if (forward && selection.head > run.closerFrom && selection.head < run.closerTo) { return true; }
  if (!forward && selection.head > run.closerFrom && selection.head < run.closerTo) { return true; }
  if (forward && selection.head >= run.from && selection.head < run.contentFrom) {
    // Deleting a displayed opener removes its paired closer too.
    view.dispatch({ changes: [{ from: run.from, to: run.contentFrom }, { from: run.closerFrom, to: run.to }],
      selection: { anchor: run.from }, userEvent: "delete.forward" });
    return true;
  }
  if (!forward && selection.head > run.from && selection.head <= run.contentFrom) {
    view.dispatch({ changes: [{ from: run.from, to: run.contentFrom }, { from: run.closerFrom, to: run.to }],
      selection: { anchor: run.from }, userEvent: "delete.backward" });
    return true;
  }
  if (forward && selection.head >= run.contentFrom && selection.head < run.contentTo) {
    const rest = view.state.sliceDoc(selection.head, run.contentTo);
    const nextEnd = selection.head + findClusterBreak(rest, 0, true);
    if (selection.head === run.contentFrom) {
      const remaining = view.state.sliceDoc(nextEnd, run.contentTo);
      const leading = remaining.match(/^\s+/u)?.[0] ?? "";
      if (leading) {
        const opener = view.state.sliceDoc(run.from, run.contentFrom);
        view.dispatch({ changes: { from: run.from, to: nextEnd + leading.length, insert: `${leading}${opener}` },
          selection: { anchor: run.from + leading.length + opener.length }, userEvent: "delete.forward" });
        return true;
      }
    }
    if (nextEnd === run.contentTo) {
      const prefix = view.state.sliceDoc(run.contentFrom, selection.head);
      const trailing = prefix.match(/\s+$/u)?.[0] ?? "";
      if (trailing || !prefix) {
        const visible = prefix.slice(0, prefix.length - trailing.length);
        const closer = view.state.sliceDoc(run.closerFrom, run.to);
        const from = visible ? selection.head - trailing.length : run.from;
        view.dispatch({ changes: { from, to: run.to, insert: visible ? `${closer}${trailing}` : trailing },
          selection: { anchor: from }, userEvent: "delete.forward" });
        return true;
      }
    }
  }
  if (forward ? selection.head !== run.closerFrom :
    selection.head !== run.closerFrom && selection.head !== run.closerTo) { return false; }
  if (!forward) {
    // A nested *** run can have one visible letter while its inner ** marks
    // sit inside contentFrom..contentTo. Delete the whole run with that letter.
    const hidden = view.state.field(visualFormatting, false)?.base.hidden;
    let visible = "";
    let cursor = run.from;
    hidden?.between(run.from, run.to, (from, to) => {
      visible += view.state.sliceDoc(cursor, from);
      cursor = to;
    });
    visible += view.state.sliceDoc(cursor, run.to);
    if ([...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(visible)].length === 1) {
      view.dispatch({ changes: { from: run.from, to: run.to },
        selection: { anchor: run.from }, userEvent: "delete.backward" });
      return true;
    }
  }
  const line = view.state.doc.lineAt(selection.head);
  if (forward) {
    if (/[`*_]/u.test(view.state.sliceDoc(run.closerTo, run.closerTo + 1))) { return true; }
    if (/^[ \t]$/u.test(view.state.sliceDoc(run.closerTo, run.closerTo + 1))) {
      const next = inlineEdges(view.state, run.closerTo + 2);
      if (next?.from === run.closerTo + 1 &&
        view.state.sliceDoc(run.from, run.contentFrom) === view.state.sliceDoc(next.from, next.contentFrom) &&
        view.state.sliceDoc(run.closerFrom, run.to) === view.state.sliceDoc(next.closerFrom, next.to)) {
        view.dispatch({ changes: { from: run.closerFrom, to: next.contentFrom },
          selection: { anchor: run.closerFrom }, userEvent: "delete.forward" });
        return true;
      }
    }
    if (run.closerTo >= line.to) { return true; }
    const next = view.state.sliceDoc(run.closerTo, line.to);
    const end = run.closerTo + findClusterBreak(next, 0, true);
    view.dispatch({ changes: { from: run.closerTo, to: end }, selection: { anchor: run.closerFrom }, userEvent: "delete.forward" });
    return true;
  }
  let contentTo = run.contentTo;
  // An outer italic run may end in an inner bold closer. Skip every nested
  // hidden closer before looking for the previous visible grapheme.
  const hidden = view.state.field(visualFormatting, false)?.base.hidden;
  for (let changed = true; changed && hidden;) {
    changed = false;
    hidden.between(run.contentFrom, contentTo, (from, to) => {
      if (to === contentTo) { contentTo = from; changed = true; }
    });
  }
  const content = view.state.sliceDoc(run.contentFrom, contentTo);
  const start = run.contentFrom + findClusterBreak(content, content.length, false);
  const removeWhole = start === run.contentFrom;
  const prefix = view.state.sliceDoc(run.contentFrom, start);
  const trailing = prefix.match(/\s+$/u)?.[0] ?? "";
  if (trailing) {
    const visible = prefix.slice(0, -trailing.length);
    const closer = view.state.sliceDoc(run.closerFrom, run.to);
    const replacement = visible ? `${closer}${trailing}` : trailing;
    const from = visible ? start - trailing.length : run.from;
    view.dispatch({ changes: { from, to: run.to, insert: replacement },
      selection: { anchor: from + (visible ? closer.length : 0) }, userEvent: "delete.backward" });
    return true;
  }
  view.dispatch({
    changes: removeWhole ? { from: run.from, to: run.to } : { from: start, to: contentTo },
    selection: { anchor: removeWhole ? run.from : start },
    userEvent: "delete.backward",
  });
  return true;
}
/** Apply one Visual DOM input while keeping hidden block and inline markers intact. */
export function handleVisualInput(view: EditorView, from: number, to: number, text: string): boolean {
  const cursor = view.state.selection.main;
  if (cursor.empty && isCodeFenceGap(view.state, cursor.head)) { return true; }
  if (from === to && typeAfterClosingFence(view, text)) { return true; }
  // A browser selection can cover the displayed punctuation without its hidden slash.
  // Replace the complete escape, or put an insertion before it, so no stray slash remains.
  const escape = escapeAt(view.state, from);
  let movedEscapeBoundary = false;
  if (escape && from === escape.from + 1) {
    from = escape.from;
    if (to >= escape.to) { to = Math.max(to, escape.to); }
    movedEscapeBoundary = true;
  }
  // DOM diffing can place identical whitespace at another hidden edge of the same node.
  // For plain insertion, the editor cursor is authoritative; composition/replacements keep
  // the browser-provided range so ongoing input-method edits are not relocated.
  if (!view.composing && from === to && cursor.empty && /^\s+$/u.test(text)) {
    from = cursor.from;
    to = cursor.to;
  }
  const blockStart = from === to && cursor.empty ? blockTextStart(view.state, from) : undefined;
  if (blockStart !== undefined && from < blockStart) {
    view.dispatch({ changes: { from: blockStart, insert: text }, selection: { anchor: blockStart + text.length }, userEvent: "input.type" });
    return true;
  }
  if (from === to && /^\s+$/u.test(text)) {
    const run = inlineEdges(view.state, from);
    const edge = run && from > run.from && from < run.contentFrom ? run.from :
      run && from > run.closerFrom && from < run.closerTo ? run.to : undefined;
    if (edge !== undefined) {
      view.dispatch({ changes: { from: edge, insert: text },
        selection: { anchor: edge + text.length }, userEvent: "input.type" });
      return true;
    }
    for (let node = syntaxTree(view.state).resolveInner(from, 1); node; node = node.parent!) {
      if (node.name !== "EmphasisMark" || from <= node.from || from >= node.to) { continue; }
      const marks = node.parent?.getChildren("EmphasisMark") ?? [];
      const position = node === marks[0] ? node.from : node.to;
      view.dispatch({ changes: { from: position, insert: text },
        selection: { anchor: position + text.length }, userEvent: "input.type" });
      return true;
    }
  }
  const preserved = replaceAcrossInlineCloser(view.state, from, to, text);
  if (preserved) { view.dispatch(preserved); return true; }
  const change = boundaryInput(view.state, from, to, text);
  if (!change && movedEscapeBoundary) {
    view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, userEvent: "input.type" });
    return true;
  }
  if (!change) { return false; }
  view.dispatch(change);
  return true;
}
