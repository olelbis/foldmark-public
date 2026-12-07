# M3 line breaks

## Scope

The merged M3 change makes existing CommonMark hard breaks visible in Visual as a small `↵`, while preserving their exact Markdown spelling: two trailing spaces or a backslash before the newline. Ordinary single newlines remain soft breaks without a marker; a blank line separates paragraphs. The safe HTML renderer already outputs hard breaks as `<br>`.

The **Line break** control and ⇧Enter insert a two-space hard break in Visual prose. Inside a quote or list item, the next line keeps the existing block prefix or indentation without creating another item. The action is one Undo step and leaves untouched BOM and CRLF bytes intact. The control is unavailable for a selection, blank line, heading, table or code; Markdown mode edits the original source directly. No dependency changed.

## Local verification

- 300 frontend tests pass, with one pre-existing diagnostic skipped; local coverage is 94.45% of statements and 97.86% of lines. A focused test checks exact source, quote/list continuation, unsupported contexts, Undo/Redo and existing hard/soft projection. The seeded interaction test treats the Visual `↵` as a cue for source whitespace when measuring deletion effects.
- The production Chromium suite passes 79/79 smoke checks, including ⇧Enter, source round trip and Undo.
- The macOS 26.7.1 Apple Silicon bundle `8708dbf87e33-dirty` builds and passes its packaged native smoke. A manual native ⇧Enter trial preserved the source and Undo. The owner confirmed the Line break control, ⇧Enter in a quote, source, Undo and the `↵` cue on 2026-11-04. Go race/vet and frontend audit pass; the application Go vulnerability scan finds none reachable. [PR #35](https://github.com/olelbis/foldmark/pull/35) passed all three CI checks (300 frontend tests, 79 browser smoke tests, Go coverage 92.4% of statements, frontend coverage 97.86% of lines) and merged.
- The [Visual screenshot](screenshots/m3-line-breaks-visual-2026-11-04.jpg) is a real native capture of [disposable sample source](../testdata/visual/line-breaks.md) from that development build. It is not a published alpha.

## Remaining scope

Enter in ordinary prose still inserts a source soft break; a blank line creates a new paragraph. A dedicated paragraph shortcut or altered Enter semantics need a separate interaction review. Escaped punctuation, reference/autolink editing and the focused nested quote/link corrections subsequently merged; the [M3 scope reconciliation](MARKDOWN_SUPPORT.md#m3-syntax-scope-toward-beta) maps their evidence and retained limits. This does not change Enter behavior or open a new paragraph-interaction task.
