# M3 find and replace

## Scope

[PR #32](https://github.com/olelbis/foldmark/pull/32) merged a Find and replace panel into the macOS editor. The toolbar button or ⌘F opens Find; ⌘⌥F opens Replace. ⌘G and ⌘⇧G navigate results, as do Enter and ⇧Enter in the query field. Matching is literal, with optional case sensitivity and wraparound. The panel reports the current position and total count. Escape or Close dismisses it.

Search maps results to the authoritative Markdown source in both modes. In Markdown mode, it searches the complete source. [PR #40](https://github.com/olelbis/foldmark/pull/40) restricts Visual results to text represented in the editor: hidden link destinations and Markdown markers are excluded, including while syntax is temporarily revealed at the caret. Text displayed in read-only table cells remains searchable, while table separators and inline markers are excluded. Next, Previous and Replace stay in the current mode, including when the result is in a read-only Visual table. Table replacement updates the source and refreshes the preview. Replace changes the selected occurrence and reports the number replaced; Replace all changes every occurrence in one undoable transaction. Replacement text is literal, not a regular-expression template. The editor preserves unrelated source, including a file's BOM and CRLF line endings. No dependency was added.

This is document-local search. Project-wide search and editable Visual table cells remain later roadmap work. No release includes this change yet.

### Visible-text follow-up (PR #40 merged)

The Visual search fix keeps the existing source offsets but filters matches through the canonical visual projection, independent of temporary syntax reveal at the caret. It excludes link destinations, delimiters, table separators and formatted markers in table cells. Markdown mode still searches the full source. Switching modes recounts immediately; Visual Replace all cannot rewrite a hidden URL. A long-document regression covers a destination near the end of the file. The already merged table-cell replacement and one-step Undo behavior remain in place.

The final branch checks passed: TypeScript, production build, 82 Chromium smoke cases, packaged native smoke, frontend coverage thresholds and the dependency audit. The full coverage run counted 337 tests with one diagnostic skipped, 98.11% lines, 94.73% statements and 88.90% branches. The owner confirmed the native Visual/Markdown result counts, URL preservation, Replace all and Undo on 2026-11-05. No new dependency was added; PR #40 merged on 2026-11-05.

## Local evidence

- 271 frontend tests pass, 1 diagnostic skipped. Coverage: 94.30% statements, 88.38% branches and 97.77% lines overall; `workspace.ts` reaches 91.61% statements and clears the 90% file gate.
- 74 production Chromium smoke checks pass, including find navigation, replace/Undo and table-source editing. TypeScript check and production build pass.
- Go race tests, `go vet`, packaged native smoke and strict ad-hoc signature verification pass. `govulncheck` and the locked frontend audit report no known vulnerabilities.
- Real [native Visual screenshot](screenshots/m3-find-replace-visual-2026-11-03.jpg) on macOS 26.7.1, 2026-11-03, from a separate local review bundle built at `2d3b22f-dirty` and a recovered copy of the disposable `testdata/visual/find-replace.md` document. The screenshot shows the search panel and active match.

The owner confirmed one-click replacement of a table result, Visual mode retention and Undo in the separate native review bundle. [Editor CI](https://github.com/olelbis/foldmark/actions/runs/41637192314) measured 97.77% frontend line coverage, passed 271 tests and 74/74 browser smoke checks, and reported no known vulnerabilities. [Desktop CI](https://github.com/olelbis/foldmark/actions/runs/41637192396) measured 86.4% Go statement coverage, passed native smoke and found no known vulnerabilities in the app or Wails CLI. [Site CI](https://github.com/olelbis/foldmark/actions/runs/41637192488) passed. All three checks succeeded before the owner merged PR #32. Duckbreast was requested as reviewer; no formal review was recorded before merge. No release is claimed.
