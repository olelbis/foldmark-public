# Optional sidebar outline

**Status:** merged in [PR #85](https://github.com/olelbis/foldmark/pull/85) as `af898d7`, alpha.13/build 13. Local automated checks, native agent review and all three final-head CI jobs passed. The owner accepted the native trial on 25 November 2026. No release or deployment.

## Use

Choose **Outline** beside **Recent** in the existing sidebar. Click a heading to move the caret and scroll to its text in Visual or Markdown. The current entry follows the caret, including edits and Undo/Redo. Recent retains the native file-opening workflow. Choose **−** to hide the selected panel or **+** to show it; the sidebar rail and selectors remain available. Selecting either view also opens it.

**⌘⌥O** opens or hides Outline and focuses its first heading when opened. Within its entries, ↑/↓ and Home/End move focus, Enter jumps, and Escape returns to writing. Native file operations temporarily disable sidebar navigation. The browser preview has no native recent-file bridge, but Outline works there.

Only the selected view and collapse flag are remembered in webview local storage (`foldmark.sidebar`); headings, file paths and document text are not stored in this preference. Existing private recent-file history is unchanged. Unavailable storage leaves a session-only choice.

## Scope and boundaries

The existing Markdown syntax tree supplies ATX and Setext headings, including nested levels, Unicode and duplicate labels with independent source positions. Fenced/indented code and escaped heading-like paragraphs do not become entries. Supported inline delimiters and link destinations are omitted from labels; labels are plain text, never HTML. Entity references retain their source spelling. Empty headings use “Untitled heading”. The existing simple export-metadata profile is excluded from the outline; this does not add a general YAML parser.

Navigation changes caret and scroll, never source or Undo history. Outline rebuilds only when visible and the document changes; caret-only movement updates the current entry without reparsing. It is a heading navigator, with the current section based on caret position; passive scrolling alone does not select a section. It does not add folding, heading reordering, a project browser or editable table cells. Larger-document performance sign-off, VoiceOver, contrast measurement and enlarged text remain separate roadmap work.

## Native review — 25 November 2026

Build: `v0.1.0-alpha.13`, build `13`, source `757dc0c84aaa-dirty`; locally signed development bundle on macOS 26.7.3 (25G342), arm64. These captures show disposable content; the owner accepted the native trial on 25 November 2026.

![Outline in the native light appearance](screenshots/m4-outline-light-normal-2026-11-25.jpg)

![Outline in the native dark appearance](screenshots/m4-outline-dark-normal-2026-11-25.jpg)

*1200×872 windows. The same light capture is used in README and the local site preview.*

![Outline keyboard focus at the minimum window size](screenshots/m4-outline-light-min-2026-11-25.jpg)

![Hidden panel at the minimum window size](screenshots/m4-outline-hidden-min-2026-11-25.jpg)

*760×600 windows: headings wrap within the rail, keyboard focus is visible, and file actions wrap. Hiding the panel leaves its selectors and show control available.*

The agent opened a BOM/CRLF copy of [the fixture](../testdata/visual/outline-review.md) through the native chooser. Eight headings appeared, metadata and a fenced fake heading were excluded, and clicking Credentials jumped in both modes. Editing the title updated its entry; Undo returned to the clean state, Redo restored the title, and another Undo restored the original. Save As produced exactly the original 942 bytes, including BOM and all 44 CRLF endings. Reopening the saved recent entry worked. Collapse/view persisted through a clean quit/relaunch. ⌘⌥O, arrow focus and Enter navigation worked natively. Both appearances were inspected at 760×600 and 1200×872; the original dark appearance was restored and only disposable unsaved content discarded.

## Automated validation

No dependency or lockfile change. Mandatory new-branch `pnpm --dir frontend audit:dependencies`: no known vulnerabilities, no exceptions. Go 1.27.4, official Node 24.19.0 for tests/build children, pnpm 11.25.0; the pnpm launcher reports embedded Node 24.22.3. Existing Vite >500 kB and duplicate `-lobjc` build warnings remain.

- `node node_modules/vitest/vitest.mjs run --coverage`: 538 passing tests, one existing diagnostic skipped; 97.87% lines (2711/2770), 88.55% branches (2670/3015), 94.37% statements (3291/3487). Both new modules measure 100% lines. Coverage exclusions/gates are unchanged.
- `node node_modules/@playwright/test/cli.js test`: all 164 Chromium checks pass. Outline checks cover long documents, duplicate labels, both modes, edit/Undo/Redo, unchanged BOM/CRLF download, local preference reload and minimum-window light/dark keyboard use.
- `node node_modules/typescript/bin/tsc --noEmit` and `make desktop`: pass. Tests also cover document replacement/recovery, safe labels, blocked storage and native file-operation locking.
- `go test -race -tags 'desktop production' -coverprofile=/private/tmp/foldmark-outline-go-coverage.out ./...`: pass; overall 84.78% statements (1053/1242), critical 90.23% (1034/1146). Native `go vet`, root/tools `go mod verify`: pass.
- `govulncheck` v1.9.0: no reachable app or CLI vulnerabilities; one CLI required-module-only finding remains outside the compiled command, as in the existing dependency review.
- Built executable `-smoke`: passes native Unicode editing, mode/history, save/reopen, template/snippet and unsaved-choice checks. `codesign --verify --deep --strict`: passes. Generated bundle metadata is product 0.1.0 / build 13. This is a local bundle, not a downloaded release-package test.

PR #85 CI confirms 538 frontend tests (one existing diagnostic skipped), 164 Chromium checks, 97.87% frontend lines, 88.55% branches and 94.37% statements; [editor run](https://github.com/olelbis/foldmark/actions/runs/45636782840). The [desktop run](https://github.com/olelbis/foldmark/actions/runs/45636782780) reports 84.8% overall Go statements; its coverage artifact measures 90.23% critical statements. The [site job](https://github.com/olelbis/foldmark/actions/runs/45636782902) also passed. README badges now target these measured reports. The native screenshots retain their actual pre-commit review-build identity. SECURITY.md was reviewed: supported versions and reporting/security behavior need no change. Source-format support is unchanged; outline-specific limits are recorded above. Site staging, HTTP smoke, link/content checks and `git diff --check` are recorded in the work log.
