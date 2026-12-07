// SPDX-License-Identifier: GPL-3.0-only
import { EditorSelection } from "@codemirror/state";
import type { EditorState, SelectionRange, Text } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import { EditorView } from "@codemirror/view";

/** Carry complete inline runs and the hidden list prefix of a fully selected task. */
export function inlineDragRange(state: EditorState): SelectionRange {
  const selected = state.selection.main;
  if (selected.empty) { return selected; }
  let { from, to } = selected;
  let changed: boolean;
  // Inner runs can expose their enclosing run's complete content after expansion.
  do {
    changed = false;
    syntaxTree(state).iterate({
      from,
      to,
      /** Parser-owned boundaries distinguish format markers from literal punctuation. */
      enter(ref) {
        if (ref.name === "Escape" && from === ref.from + 1 && to >= ref.to) {
          from = ref.from;
          changed = true;
          return;
        }
        if (!["StrongEmphasis", "Emphasis", "Strikethrough", "InlineCode", "Link"].includes(ref.name)) { return; }
        if (ref.name === "Link" && !ref.node.getChild("URL")) { return; }
        const marks = ref.node.getChildren(ref.name === "InlineCode" ? "CodeMark" : ref.name === "Link" ? "LinkMark" : ref.name === "Strikethrough" ? "StrikethroughMark" : "EmphasisMark");
        const first = marks[0];
        const last = ref.name === "Link" ? marks.find((mark) => state.sliceDoc(mark.from, mark.to) === "]") : marks[marks.length - 1];
        if (!first || !last || first === last) { return; }
        if (from <= first.to && to >= last.from && (from > ref.from || to < ref.to)) {
          from = Math.min(from, ref.from);
          to = Math.max(to, ref.to);
          changed = true;
        }
      },
    });
  } while (changed);
  syntaxTree(state).iterate({
    from,
    to,
    /** A checkbox-to-item-end selection owns its list marker, indentation and children. */
    enter(ref) {
      if (ref.name !== "ListItem") { return; }
      const marker = ref.node.getChild("Task")?.getChild("TaskMarker");
      if (!marker || from !== marker.from) { return; }
      const end = state.doc.lineAt(ref.to);
      if (to !== ref.to && !(to === end.to + 1 && ref.to === end.to)) { return; }
      const line = state.doc.lineAt(ref.from);
      // Quoted tasks have another block prefix: do not pull only part of that structure.
      if (state.sliceDoc(line.from, ref.from).trim()) { return; }
      from = line.from;
      return false;
    },
  });
  return selected.anchor <= selected.head ? EditorSelection.range(from, to) : EditorSelection.range(to, from);
}

/** Let CodeMirror's native move/copy/undo path carry the complete selected Markdown. */
export function visualDragFormatting() {
  let pending: { readonly selection: EditorSelection; readonly doc: Text } | undefined;
  return EditorView.domEventHandlers({
    /** Expand before the default drag handler captures its deletion range and transfer data. */
    dragstart(_event, view) {
      if (view.state.readOnly) { return false; }
      const expanded = inlineDragRange(view.state);
      if (!expanded.eq(view.state.selection.main)) {
        pending = { selection: view.state.selection, doc: view.state.doc };
        view.dispatch({ selection: view.state.selection.replaceRange(expanded) });
      }
      return false;
    },
    /** Cancelled/copy-only drags restore the original visible selection without editing source. */
    dragend(_event, view) {
      if (pending && view.state.doc === pending.doc) {
        view.dispatch({ selection: pending.selection });
      }
      pending = undefined;
      return false;
    },
  });
}
