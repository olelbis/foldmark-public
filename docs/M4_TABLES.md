# Visual table cell and alignment editing

[Mixed long-document evidence, 1 December 2026](M4_MIXED_DOCUMENT.md): isolated alpha.21 session with 1,000 sections, 16 images and 16 tables; two edits survive native save/reopen exactly. This does not extend supported syntax or performance guarantees.

**Status:** alpha.14/build 14 merged in [PR #86](https://github.com/olelbis/foldmark/pull/86) as `08bc464`. Native agent checks and all three final-head CI jobs passed; the owner accepted the completed native trial on 25 November 2026. No release or deployment.

PR #100 integrates alpha.21 with [actionable feedback for refused direct Visual edits](M4_TABLE_SELECTION_FEEDBACK.md), including selections containing a table; source protection remains. Use Markdown to delete/replace the table, or select a cell to edit its contents. Isolated agent-native review and real captures are complete; merge confirmed; prepared alpha.20 does not yet contain this feedback.

## Use

In Visual, click an existing table cell, including a header or empty source cell. Type plain text, select words and use **B**, **I** or **Link** to format without typing Markdown. The **Cell preview** shows the result immediately; links and document HTML in that preview are inert. The content field also exposes the generated inline Markdown for direct edits. It supports one line; row/column structural changes still use Markdown mode.

**Column alignment** (Default, Left, Center, Right) changes the entire column. **Apply cell** commits content, formatting and alignment as one document Undo step and returns focus to the cell. **Cancel** or Escape discards the complete draft. The form stays in the viewport for a table near the end of a long document; when Link fields make it tall, it scrolls internally.

**Undo cell edit / Redo cell edit** act only on the local draft. In Cell content, ⌘B/⌘I format a selection or the word at the cursor, ⌘K opens Link fields and ⌘Z/⌘⇧Z use draft history. Select a label and choose Link, enter its destination, then Apply link; an existing inline link can be selected to edit it. URL validation is shared with the document editor. Cancel link/Escape leaves the cell draft intact; a second Escape cancels the whole cell form. Apply cell also validates any pending link before committing. Typing in the content field closes stale Link fields.

Tab reaches cell buttons; Enter/Space opens one. In Cell content, Enter applies unless an IME composition is active. Tab moves through available controls. With a cell button focused, ⌘Z/⌘⇧Z act on document history and Escape returns to writing. Native file operations and mode/document changes close the temporary form. If the document changes while the form is open, Apply rejects the stale draft.

Unescaped pipes are escaped automatically; existing escapes and other inline syntax are retained. A line break or a change that would alter the parsed table structure is rejected with feedback, leaving source and draft available. Formatting controls do not modify literal code. This is a source field plus controls/preview, rather than a separate rich-text editor embedded in each cell.

## Source preservation and limits

The existing Markdown parser identifies cells and separators. Empty slots are retained instead of being dropped by the old preview. Apply replaces only the selected content span and, when changed, that column's alignment-marker span. It retains other cells, delimiter dash lengths, optional outer pipes, quote/list prefixes, padding, adjacent blocks, BOM and original line endings. Candidate source is reparsed in its complete document context; altered table extent, row count or per-row cell count is rejected. Direct Visual typing/paste/drop into atomic table source remains protected; only this validated command passes the table guard. Existing size and read-only gates still apply. No dependency or native file API changed.

There are no row/column insertion, deletion or reorder controls. Ragged rows keep only their existing source cells; missing cells cannot be selected. Extra body cells beyond the header remain visible and preserved but their edit buttons are disabled. Other cell syntax can remain literal, images remain source text and links stay inert in the preview. The form does not claim full CommonMark/GFM support, accessible grid semantics or general YAML support. Broader accessibility, downloaded-package testing and performance sign-off remain separate roadmap work.

## Native review — 25 November 2026

Local `v0.1.0-alpha.14`, build `14`, source `30a6d63b4bb5-dirty`, macOS 26.7.3 (25G342), arm64. About and generated bundle metadata agree. The captures show disposable content; they identify the actual uncommitted review build, not a release. The owner accepted the completed native trial on 25 November 2026.

![Native cell content and alignment form in light appearance](screenshots/m4-table-light-form-2026-11-25.jpg)

![Native table with bold, italic and linked cell content](screenshots/m4-table-dark-result-2026-11-25.jpg)

*1200×872 windows. The light form image is shared by README and the local website source.*

![Cell form at the minimum light window](screenshots/m4-table-light-min-2026-11-25.jpg)

![Cell form at the minimum dark window](screenshots/m4-table-dark-min-2026-11-25.jpg)

*760×600 windows: content, alignment, Cancel and Apply remain visible; keyboard focus has a theme-aware border.*

The first native pass checked cell/alignment preservation using Japanese/bold/pipe source and Center→Right alignment; its original 398-byte fixture remained unchanged and its 424-byte Save As copy matched exactly. Owner feedback then identified that the source-only field did not meet the Visual formatting goal. The current screenshots supersede that first form and show the completed controls.

In the final native pass, the agent opened a fresh BOM/CRLF copy of [the fixture](../testdata/visual/table-edit-review.md), typed `Ready guide` into Queue's empty Status cell, selected words and clicked Bold, Italic and Link without manually typing markers. The draft became `**Ready** *[guide](https://example.com)*`; its safe preview displayed the styles. Local Undo/Redo removed/restored the link without dirtying the document. Apply cell committed the complete result; native ⌘Z from cell focus returned to clean source and ⌘⇧Z restored it. Draft ⌘Z also restored a toggled bold style locally. Save As and Recent reopen retained all formatting; independent byte comparison verified only that one cell span changed: 438 saved bytes versus 398 original, including BOM and all 16 CRLF endings. Both appearances and the normal/minimum windows were inspected; the original dark appearance was restored. The owner accepted this completed native trial on 25 November 2026.

## Validation

Mandatory branch-start `pnpm --dir frontend audit:dependencies`: no known vulnerabilities, no exceptions. No lockfile/dependency change. Go 1.27.4, official Node 24.19.0 for tests/build children, pnpm 11.25.0; the pnpm launcher reports embedded Node 24.22.3. Existing Vite chunk-size and duplicate `-lobjc` warnings remain.

The completed-control suite passes **554 tests**, one existing diagnostic skipped, with **97.99% lines** (2935/2995), **94.33% statements** (3577/3792), **88.71% branches** (2886/3253) and 94.92% functions. The draft module measures 100% lines / 92.59% statements and passes its gate. All **170 Chromium checks pass**. Exact commands and presentation checks are recorded in [the work log](WORK_LOG.md#2026-11-25--visual-table-cellalignment-candidate). The shared document-link command now exposes a pure transaction builder so the draft reuses its URL validation and serialization; the document wrapper retains its existing behavior. Source-edit and draft modules each have a 90% line/statement gate. Existing Go coverage remains 84.78% overall (1053/1242) and 90.23% critical (1034/1146); Go code/metadata did not change during this completion.

The earlier native-control service failure was resolved by resetting its session. The final native pass verifies both draft and document Undo shortcuts; no native shortcut check remains blocked. The owner accepted the completed native trial on 25 November 2026. Previous concurrent-run timing failures remain recorded in the work log; final unit coverage uses two workers without lowering any test/coverage threshold.

Tests use the real source-history and Visual transaction guards and cover quotes, optional pipes, empty/ragged cells, safe inline labels, stale drafts, no-op Apply, mode/recovery/file-operation transitions and a browser byte-for-byte download through Undo/Redo. The focused pointer/transfer regressions are retained. Native local-bundle smoke and strict signature verification pass; this is not a downloaded-package or second-Mac test.

SECURITY.md and dependency inventory were reviewed: no policy, reporting, supported-version or dependency change is needed. Source-format support is unchanged; the support matrix and current limitations distinguish cell-form editing from structural editing in Markdown. PR #86 CI confirms the 554 frontend tests, 170 Chromium checks, 97.99% frontend lines and 88.71% branches in the [editor run](https://github.com/olelbis/foldmark/actions/runs/45659448284). The [desktop coverage artifact](https://github.com/olelbis/foldmark/actions/runs/45659448327) measures 84.78% overall and 90.23% critical Go statements and its native smoke passed. The [site job](https://github.com/olelbis/foldmark/actions/runs/45659448436) also passed. README badges target these measured reports. Screenshot labels retain their actual pre-commit review-build identity.
