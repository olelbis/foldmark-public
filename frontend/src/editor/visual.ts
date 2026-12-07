// SPDX-License-Identifier: GPL-3.0-only
import { EditorState, Facet, StateEffect, StateField, Transaction } from "@codemirror/state";
import { Decoration, EditorView, WidgetType } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { setTaskChecked } from "./commands";
import { editableTable, escapeTablePipes, isTableEdit } from "./table-edit";
import type { EditableTable } from "./table-edit";
import { safeImagePath } from "./html";

/** Report a rejected direct table edit without changing source, selection or undo history. */
export const tableEditBlocked = StateEffect.define<null>();

/** Native resolution accepts only a document-relative image path. */
export type VisualImageResolver = (path: string) => Promise<string>;
export const visualImageResolver = Facet.define<VisualImageResolver | null, VisualImageResolver | null>({ combine: values => values[0] ?? null });
export type VisualCodeCopy = (code: string) => void;
export const visualCodeCopy = Facet.define<VisualCodeCopy | null, VisualCodeCopy | null>({ combine: values => values[0] ?? null });

/** An image is atomic in Visual; a missing asset remains visibly identifiable. */
class ImageWidget extends WidgetType {
  constructor(private readonly label: string, private readonly path: string | null, private readonly resolve: VisualImageResolver | null) { super(); }

  eq(other: ImageWidget): boolean { return this.label === other.label && this.path === other.path && this.resolve === other.resolve; }

  toDOM(): HTMLElement {
    const panel = document.createElement("span");
    panel.className = "fm-image-panel";
    panel.contentEditable = "false";
    panel.setAttribute("aria-label", `Image: ${this.label || "untitled"}`);
    const fallback = () => {
      panel.replaceChildren();
      panel.classList.add("fm-image-missing");
      panel.setAttribute("aria-label", `Image unavailable: ${this.label || "untitled"}`);
      panel.textContent = `[Image unavailable: ${this.label || "untitled"}]`;
    };
    if (!this.path || !this.resolve) { fallback(); return panel; }
    panel.textContent = `Loading image: ${this.label || "untitled"}`;
    void this.resolve(this.path).then((dataUrl) => {
      if (!/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) { fallback(); return; }
      const image = document.createElement("img");
      image.src = dataUrl;
      image.alt = this.label;
      image.loading = "lazy";
      image.onerror = fallback;
      panel.replaceChildren(image);
    }).catch(fallback);
    return panel;
  }

  ignoreEvent(): boolean { return true; }
}

/** Replace a Markdown list marker with a presentation-only bullet or number. */
class ListMarker extends WidgetType {
  /** Keep the original number for ordered lists without changing source bytes. */
  constructor(private readonly label: string) { super(); }

  /** Reuse an unchanged marker when the document is decorated again. */
  eq(other: ListMarker): boolean { return this.label === other.label; }

  /** Render text safely; widgets never interpret document content as HTML. */
  toDOM(): HTMLElement {
    const marker = document.createElement("span");
    marker.className = "fm-list-marker";
    marker.textContent = this.label;
    return marker;
  }
}

/** Present a fence's language without inserting text into the Markdown document. */
class CodeLanguageLabel extends WidgetType {
  constructor(private readonly language: string, private readonly code: string, private readonly copy: VisualCodeCopy | null) { super(); }

  /** Reuse an unchanged label when the parser projection is rebuilt. */
  eq(other: CodeLanguageLabel): boolean { return this.language === other.language && this.code === other.code && this.copy === other.copy; }

  /** Use textContent so document-provided labels cannot become markup. */
  toDOM(): HTMLElement {
    const label = document.createElement("span");
    label.className = "fm-code-language";
    const title = document.createElement("span");
    title.textContent = this.language || "Code";
    label.append(title);
    if (this.copy) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "fm-copy-code";
      button.textContent = "Copy code";
      button.setAttribute("aria-label", `Copy ${this.language || "code"} block`);
      button.disabled = !this.code.trim();
      button.addEventListener("click", (event) => { event.stopPropagation(); this.copy?.(this.code); });
      label.append(button);
    }
    return label;
  }

  ignoreEvent(): boolean { return true; }
}

/** Show a source-backed thematic break as one inert visual separator. */
class HorizontalRuleWidget extends WidgetType {
  toDOM(): HTMLElement {
    const rule = document.createElement("div");
    rule.className = "fm-horizontal-rule";
    rule.setAttribute("role", "separator");
    rule.setAttribute("aria-label", "Horizontal rule");
    return rule;
  }
}

/** Show an explicit hard break without exposing its trailing spaces or slash. */
class HardBreakWidget extends WidgetType {
  toDOM(): HTMLElement {
    const marker = document.createElement("span");
    marker.className = "fm-hard-break";
    marker.setAttribute("aria-label", "Hard line break");
    marker.title = "Hard line break";
    marker.textContent = "↵";
    return marker;
  }
}

/** An accessible task checkbox edits only its Markdown marker through the shared editor history. */
class TaskCheckbox extends WidgetType {
  constructor(private readonly from: number, private readonly checked: boolean) { super(); }

  eq(other: TaskCheckbox): boolean { return this.from === other.from && this.checked === other.checked; }

  toDOM(view: EditorView): HTMLElement {
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "fm-task-checkbox";
    checkbox.checked = this.checked;
    checkbox.setAttribute("aria-label", "Task complete");
    checkbox.addEventListener("change", () => {
      if (view.state.readOnly) { checkbox.checked = this.checked; return; }
      setTaskChecked(view, this.from, checkbox.checked);
    });
    return checkbox;
  }

  ignoreEvent(): boolean { return true; }
}

/** Display safe cell previews and explicit buttons for the controlled cell editor. */
class TableWidget extends WidgetType {
  constructor(private readonly markdown: string, private readonly model: EditableTable, private readonly readOnly: boolean) { super(); }

  /** Recreate controls when source offsets, document content or editability change. */
  eq(other: TableWidget): boolean { return this.model.from === other.model.from && this.readOnly === other.readOnly && this.markdown.slice(this.model.from, this.model.to) === other.markdown.slice(other.model.from, other.model.to); }

  /** Keep document markup inert; only the dedicated form can commit cell edits. */
  toDOM(): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "fm-table-panel";
    panel.contentEditable = "false";
    const hint = document.createElement("p");
    hint.className = "fm-table-hint";
    hint.textContent = "Table · Select a cell to edit content and column alignment";
    panel.append(hint);
    const table = document.createElement("table");
    this.model.rows.forEach((values, rowIndex) => {
      const section = rowIndex === 0 ? document.createElement("thead") : table.tBodies[0] ?? document.createElement("tbody");
      const row = document.createElement("tr");
      values.forEach((value, index) => {
        const cell = document.createElement(rowIndex === 0 ? "th" : "td");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "fm-table-cell";
        button.dataset.action = "table-cell";
        button.dataset.tableFrom = String(this.model.from);
        button.dataset.tableRow = String(rowIndex);
        button.dataset.tableColumn = String(index);
        button.setAttribute("aria-label", `Edit table row ${rowIndex + 1}, column ${index + 1}`);
        button.title = "Edit cell and column alignment";
        button.disabled = this.readOnly || index >= this.model.divider.length;
        if (value.node) { appendTableInline(button, value.node, this.markdown); }
        if (!button.textContent) { button.append(document.createTextNode("\u00a0")); }
        if (this.model.alignment[index]) { cell.style.textAlign = this.model.alignment[index]!; }
        cell.append(button);
        row.append(cell);
      });
      section.append(row);
      if (!section.parentNode) { table.append(section); }
    });
    panel.append(table);
    // Block-widget margins are outside CodeMirror's measured height; own the gap as padding.
    const widget = document.createElement("div");
    widget.className = "fm-table-widget";
    widget.contentEditable = "false";
    widget.append(panel);
    return widget;
  }

  /** Browser buttons handle focus/activation; CodeMirror must not edit the atomic source. */
  ignoreEvent(): boolean { return true; }
}

/** Parser members needed to read table rows without changing the syntax tree. */
interface TableSyntaxNode {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly firstChild: TableSyntaxNode | null;
  readonly nextSibling: TableSyntaxNode | null;
}

/** Render supported inline syntax with DOM text nodes, never document-provided HTML. */
function appendTableInline(parent: HTMLElement, node: TableSyntaxNode, source: string, from = node.from, to = node.to): void {
  let position = from;
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.to <= from || child.from >= to) { continue; }
    if (child.from > position) { parent.append(document.createTextNode(source.slice(position, child.from))); }
    if (child.name === "Escape") {
      parent.append(document.createTextNode(source.slice(child.from + 1, child.to)));
    } else if (child.name === "EmphasisMark" || child.name === "StrikethroughMark" || child.name === "CodeMark") {
      // Delimiters are represented by the surrounding semantic element.
    } else if (["Emphasis", "StrongEmphasis", "Strikethrough", "InlineCode"].includes(child.name)) {
      const tag = child.name === "Emphasis" ? "em" : child.name === "StrongEmphasis" ? "strong" : child.name === "Strikethrough" ? "del" : "code";
      const element = document.createElement(tag);
      appendTableInline(element, child, source);
      // GFM consumes the pipe escape even inside a table-cell code span.
      if (child.name === "InlineCode") { element.textContent = element.textContent!.replaceAll("\\|", "|"); }
      parent.append(element);
    } else if (child.name === "Link") {
      const parts: TableSyntaxNode[] = [];
      for (let part = child.firstChild; part; part = part.nextSibling) { parts.push(part); }
      const opening = parts.find((part) => part.name === "LinkMark" && source.slice(part.from, part.to) === "[");
      const closing = parts.find((part) => part.name === "LinkMark" && source.slice(part.from, part.to) === "]");
      if (opening && closing && parts.some((part) => part.name === "URL")) {
        const label = document.createElement("span");
        label.className = "fm-link";
        appendTableInline(label, child, source, opening.to, closing.from);
        parent.append(label);
      } else { parent.append(document.createTextNode(source.slice(child.from, child.to))); }
    } else { parent.append(document.createTextNode(source.slice(child.from, child.to))); }
    position = child.to;
  }
  if (position < to) { parent.append(document.createTextNode(source.slice(position, to))); }
}

/** Preview a draft through the same inert inline renderer as the table, never imported HTML. */
export function tableCellPreview(value: string): HTMLElement {
  const preview = document.createElement("div");
  if (/[\r\n\u0000]/.test(value)) { preview.textContent = value; return preview; }
  const source = `| Cell |\n| --- |\n| ${escapeTablePipes(value)} |`;
  const model = editableTable(EditorState.create({ doc: source }), 0);
  const cell = model?.rows[1]?.[0];
  if (cell?.node) { appendTableInline(preview, cell.node, source); }
  return preview;
}

/** Read source-aware slots so empty cells retain their column and remain selectable. */
function tableWidget(state: EditorState, node: { from: number }): TableWidget | null {
  const model = editableTable(state, node.from);
  return model ? new TableWidget(state.doc.toString(), model, state.readOnly) : null;
}

/** Block classes that do not depend on the document and must not be allocated per syntax node. */
const inlineClasses: Readonly<Record<string, string>> = {
  StrongEmphasis: "fm-strong",
  Emphasis: "fm-emphasis",
  Strikethrough: "fm-strikethrough",
  InlineCode: "fm-inline-code",
  Blockquote: "fm-quote",
};

/** Syntax tokens replaced by widgets or hidden entirely in visual mode. */
const hiddenSyntax = new Set(["HeaderMark", "EmphasisMark", "StrikethroughMark", "CodeMark", "CodeInfo", "QuoteMark", "ListMark"]);

/** Marks whose following source space is part of the hidden prefix, not document text. */
const spacedHiddenSyntax = new Set(["HeaderMark", "QuoteMark", "ListMark"]);

/** Heading node names produced by the Markdown parser, including the level digit. */
const headingName = /^(?:ATX|Setext)Heading[1-6]$/;

/** Formatting and atomic hidden syntax share one parse of the source document. */
export interface VisualProjection {
  readonly decorations: DecorationSet;
  readonly hidden: DecorationSet;
}

/** Keep the complete projection so moving the caret only filters nearby marks. */
interface RevealProjection extends VisualProjection {
  readonly base: VisualProjection;
}

/** Opt out only in spike controls that compare against the unchanged model. */
export const visualRevealMode = Facet.define<boolean, boolean>({ combine: (values) => values[0] ?? true });

/** Source spans of inline constructs currently touched by the selection. */
function activeInlineRanges(state: EditorState): readonly { from: number; to: number }[] {
  const { from, to } = state.selection.main;
  const ranges: { from: number; to: number }[] = [];
  const collect = (node: { name: string; from: number; to: number; node: { getChild(name: string): unknown } }) => {
    if (!["Emphasis", "StrongEmphasis", "Strikethrough", "InlineCode", "Link", "Autolink", "Escape"].includes(node.name) ||
      (node.name === "Link" && !node.node.getChild("URL"))) { return; }
    if (from === to ? node.from <= from && node.to >= to : node.from < to && node.to > from) {
      ranges.push({ from: node.from, to: node.to });
    }
  };
  // The parser visits only the selected span; unlike the complete decoration
  // rebuild this also keeps a caret move independent of document length.
  syntaxTree(state).iterate({ from: Math.max(0, from - 1), to: Math.min(state.doc.length, Math.max(from + 1, to)), enter: collect });
  return ranges;
}

/** Reveal only hidden punctuation inside the active inline construct. */
function revealAtSelection(state: EditorState, base: VisualProjection): RevealProjection {
  const active = activeInlineRanges(state);
  if (!active.length) { return { ...base, base }; }
  const blockMarks: { from: number; to: number }[] = [];
  syntaxTree(state).iterate({
    from: Math.min(...active.map((range) => range.from)),
    to: Math.max(...active.map((range) => range.to)),
    enter(node) {
      if (spacedHiddenSyntax.has(node.name)) { blockMarks.push({ from: node.from, to: node.to }); }
    },
  });
  const visible = (from: number, to: number) => active.some((range) => from >= range.from && to <= range.to) &&
    !blockMarks.some((mark) => from < mark.to && to > mark.from);
  return {
    base,
    decorations: base.decorations.update({ filter: (from, to, value) => !value.spec.widget && value.spec.class === undefined ? !visible(from, to) : true }),
    hidden: base.hidden.update({ filter: (from, to) => !visible(from, to) }),
  };
}

/** Style maintained parser nodes while keeping Markdown delimiters out of visual editing. */
export function visualProjection(state: EditorState): VisualProjection {
  const decorations: ReturnType<Decoration["range"]>[] = [];
  const hidden: ReturnType<Decoration["range"]>[] = [];
  syntaxTree(state).iterate({
    /** Unknown syntax remains literal; recognized syntax never becomes imported HTML. */
    enter(node) {
      const { name } = node.type;
      if (name === "Table") {
        const widget = tableWidget(state, node);
        if (widget) {
          const replacement = Decoration.replace({ widget, block: true }).range(node.from, node.to);
          decorations.push(replacement);
          hidden.push(replacement);
          return false;
        }
      }
      if (name === "HorizontalRule") {
        const replacement = Decoration.replace({ widget: new HorizontalRuleWidget(), block: true }).range(node.from, node.to);
        decorations.push(replacement);
        hidden.push(replacement);
        return false;
      }
      if (name === "HardBreak" && node.to > node.from + 1) {
        // The parser includes the newline. Replace only the source marker so
        // CodeMirror retains the real line boundary and its normal caret flow.
        const replacement = Decoration.replace({ widget: new HardBreakWidget() }).range(node.from, node.to - 1);
        decorations.push(replacement);
        hidden.push(replacement);
      }
      if (name === "Escape" && state.doc.sliceString(node.from, node.from + 1) === "\\") {
        // Present the escaped character literally while retaining its source backslash.
        const replacement = Decoration.replace({}).range(node.from, node.from + 1);
        decorations.push(replacement);
        hidden.push(replacement);
      }
      if (name === "Image") {
        const source = state.doc.sliceString(node.from, node.to);
        const parts = [];
        for (let child = node.node.firstChild; child; child = child.nextSibling) { parts.push(child); }
        const url = parts.find((part) => part.name === "URL");
        const marks = parts.filter((part) => part.name === "LinkMark");
        const label = marks.length >= 2 ? state.doc.sliceString(marks[0]!.to, marks[1]!.from) : source;
        const relative = url ? safeImagePath(state.doc.sliceString(url.from, url.to)) : null;
        const replacement = Decoration.replace({ widget: new ImageWidget(label, relative, state.facet(visualImageResolver)) }).range(node.from, node.to);
        decorations.push(replacement);
        hidden.push(replacement);
        return false;
      }
      if (headingName.test(name)) {
        decorations.push(Decoration.line({ class: `fm-heading fm-h${name.slice(-1)}` }).range(node.from));
      }
      if (name === "FencedCode" || name === "CodeBlock") {
        const first = state.doc.lineAt(node.from);
        const last = state.doc.lineAt(Math.max(node.from, node.to - 1));
        for (let number = first.number; number <= last.number; number += 1) {
          const edge = number === first.number ? " fm-code-start" : number === last.number ? " fm-code-end" : "";
          decorations.push(Decoration.line({ class: `fm-code-line${edge}` }).range(state.doc.line(number).from));
        }
      }
      if (name === "Link") {
        const parts = [];
        for (let child = node.node.firstChild; child; child = child.nextSibling) { parts.push(child); }
        const opening = parts.find((part) => part.name === "LinkMark" && state.doc.sliceString(part.from, part.to) === "[");
        const closing = parts.find((part) => part.name === "LinkMark" && state.doc.sliceString(part.from, part.to) === "]");
        // Only inline links with a destination are editable here. Reference links stay literal.
        if (opening && closing && parts.some((part) => part.name === "URL")) {
          decorations.push(Decoration.mark({ class: "fm-link" }).range(opening.to, closing.from));
          for (const [from, to] of [[opening.from, opening.to], [closing.from, node.to]] as const) {
            const replacement = Decoration.replace({}).range(from, to);
            decorations.push(replacement);
            hidden.push(replacement);
          }
        }
      }
      if (name === "Autolink") {
        const url = node.node.getChild("URL");
        if (url) {
          decorations.push(Decoration.mark({ class: "fm-link" }).range(url.from, url.to));
          for (const [from, to] of [[node.from, url.from], [url.to, node.to]] as const) {
            const replacement = Decoration.replace({}).range(from, to);
            decorations.push(replacement);
            hidden.push(replacement);
          }
        }
      }
      if (name === "URL" && node.node.parent?.name === "Paragraph") {
        decorations.push(Decoration.mark({ class: "fm-link" }).range(node.from, node.to));
      }
      const className = inlineClasses[name];
      if (className) {
        decorations.push(Decoration.mark({ class: className }).range(node.from, node.to));
      }
      if (hiddenSyntax.has(name)) {
        let to = node.to;
        if (spacedHiddenSyntax.has(name) && state.doc.sliceString(to, to + 1) === " ") {
          to += 1;
        }
        const marker = state.doc.sliceString(node.from, node.to);
        // A task checkbox is its own visible marker; showing the list bullet too
        // would make each task look like two separate controls.
        const taskItem = name === "ListMark" && /^[ \t]*\[[ xX]\]/.test(state.doc.sliceString(to, to + 6));
        let widget: WidgetType | undefined;
        if (name === "ListMark" && !taskItem) { widget = new ListMarker(/^\d/.test(marker) ? marker : "•"); }
        if (name === "CodeMark") {
          const parent = node.node.parent;
          if (parent?.name === "FencedCode" && parent.getChild("CodeMark")?.from === node.from) {
            const info = parent.getChild("CodeInfo");
            const code: string[] = [];
            for (let child = parent.firstChild; child; child = child.nextSibling) {
              if (child.name === "CodeText") { code.push(state.doc.sliceString(child.from, child.to)); }
            }
            widget = new CodeLanguageLabel(info ? state.doc.sliceString(info.from, info.to).trim() : "", code.join("\n"), state.facet(visualCodeCopy));
          }
        }
        const replacement = Decoration.replace({ widget }).range(node.from, to);
        decorations.push(replacement);
        hidden.push(replacement);
      }
      if (name === "TaskMarker") {
        const checked = /^\[[xX]\]$/.test(state.doc.sliceString(node.from, node.to));
        const to = state.doc.sliceString(node.to, node.to + 1) === " " ? node.to + 1 : node.to;
        const replacement = Decoration.replace({ widget: new TaskCheckbox(node.from, checked) }).range(node.from, to);
        decorations.push(replacement);
        hidden.push(replacement);
      }
    },
  });
  return { decorations: Decoration.set(decorations, true), hidden: Decoration.set(hidden, true) };
}

/** Expose decoration-only results for parser/projection checks without a browser view. */
export function visualDecorations(state: EditorState): DecorationSet {
  return visualProjection(state).decorations;
}

/** Keep syntax hidden even while editing; arrow navigation skips its invisible positions. */
export const visualFormatting = StateField.define<RevealProjection>({
  create(state) {
    const base = visualProjection(state);
    return state.facet(visualRevealMode) ? revealAtSelection(state, base) : { ...base, base };
  },
  /** Rebuild after an edit; a caret move filters the cached full projection. */
  update(value, transaction) {
    const tableReadOnlyChanged = transaction.startState.readOnly !== transaction.state.readOnly;
    const imageResolverChanged = transaction.startState.facet(visualImageResolver) !== transaction.state.facet(visualImageResolver);
    const codeCopyChanged = transaction.startState.facet(visualCodeCopy) !== transaction.state.facet(visualCodeCopy);
    if (!transaction.state.facet(visualRevealMode) && !transaction.docChanged &&
      !tableReadOnlyChanged && !imageResolverChanged && !codeCopyChanged && syntaxTree(transaction.startState) === syntaxTree(transaction.state)) { return value; }
    if (!transaction.docChanged && transaction.state.selection.eq(transaction.startState.selection) &&
      !tableReadOnlyChanged && !imageResolverChanged && !codeCopyChanged && syntaxTree(transaction.startState) === syntaxTree(transaction.state)) {
      return value;
    }
    const base = transaction.docChanged || tableReadOnlyChanged || imageResolverChanged || codeCopyChanged || syntaxTree(transaction.startState) !== syntaxTree(transaction.state)
      ? visualProjection(transaction.state) : value.base;
    return transaction.state.facet(visualRevealMode) ? revealAtSelection(transaction.state, base) : { ...base, base };
  },
  provide: (field) => [
    EditorView.decorations.from(field, (projection) => projection.decorations),
    EditorView.atomicRanges.of((view) => view.state.field(field).hidden),
    EditorState.transactionFilter.of((transaction) => {
      if (!transaction.docChanged || isTableEdit(transaction) || transaction.isUserEvent("undo") || transaction.isUserEvent("redo")) { return transaction; }
      let touchesTable = false;
      const tree = syntaxTree(transaction.startState);
      transaction.changes.iterChanges((from, to) => {
        // Inspect only the edited span; a full-document scan on every keystroke
        // would make long writing sessions slower even without tables.
        tree.iterate({
          from: Math.max(0, from - 1),
          to: Math.min(transaction.startState.doc.length, Math.max(from + 1, to)),
          enter(node) {
            if (node.name !== "Table") { return; }
            if (from === to ? from > node.from && from < node.to : from < node.to && to > node.from) {
              touchesTable = true;
            }
            return false;
          },
        });
      });
      // Deliver feedback as an effect-only transaction. The view can explain the
      // refusal after state update, without dispatching or touching DOM in a filter.
      return touchesTable ? { effects: tableEditBlocked.of(null), annotations: Transaction.addToHistory.of(false) } : transaction;
    }),
  ],
});
