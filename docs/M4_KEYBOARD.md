# M4 keyboard workflow review

**Status:** [PR #88](https://github.com/olelbis/foldmark/pull/88) merged as `e1e5817`, implementation `43954f0`, alpha.16/build 16. Local verification is complete; the owner accepted the scoped result and confirmed merge on 26 November 2026. The review starts from clean integrated alpha.15 `6af13968089d`. No public release or deployment. GitHub Actions remains disabled through 7 December 2026 inclusive under the owner's spending instruction; no new CI result is claimed. README badges retain measured PR #87 evidence.

## Scope and reproduced defect

Review keyboard access to the writing area, formatting/mode controls, Recent/Outline, Insert and existing table-cell editing. Exercise forward/backward focus and Escape returns with disposable Markdown; fix concrete reproduced failures. No new feature, dependency, global keyboard preference, VoiceOver/contrast audit or general syntax-testing campaign is included.

The extended existing production-browser menu check fails before the correction: Down reaches Code block, then attempts to focus hidden Image instead of the next visible Horizontal rule. The browser never exposes native-only Image/Snippet controls, so focus remains stuck. The correction uses only visible, enabled buttons for initial focus, reverse opening and navigation. The same controls remain present in the native app when configured. Escape, Tab, source and Undo behavior are unchanged.

## Native baseline review - 26 November 2026

Apple Silicon, macOS 26.7.3 (25G342), alpha.15/build 15, clean `6af13968089d`. After initial focus placement, the following tasks use keyboard actions:

| Workflow | Observed result |
| --- | --- |
| Editor and toolbar | Option-Shift-Tab reaches Markdown from the document; Space activates it. Toolbar controls and Insert are reachable. |
| Recent and Outline | Command-Option-O opens/focuses Outline; arrows and Enter navigate headings; Escape returns to writing. Option-Shift-Tab reaches the sidebar switches; Space selects Recent and Option-Tab reaches the first recent item without opening it. |
| Insert | Down opens the menu, arrows reach Code block, Enter opens Language, Escape cancels. Escape from the menu focuses Insert. |
| Table cells | Option-Tab from the document reaches a cell; Enter opens Cell content, Tab reaches alignment, Shift-Tab returns. Option-Shift-Tab reaches cell Link. Escape closes Link fields first, then cancels the cell form and visibly restores cell focus; a further Escape returns to writing. |
| Save As | Command-Shift-S opens the native chooser; Escape cancels without losing the buffer. A second keyboard-only Save As writes the disposable document; all 114 saved bytes exactly match the intended fixture. |

The current macOS preference makes plain Tab skip buttons. Option-Tab/Option-Shift-Tab includes them; no system setting was altered. Insert's explicit Tab handler and list indentation remain context-specific. A transient native accessibility snapshot omitted the editor subtree after cell cancellation while the screenshot showed the correct focused cell and subsequent keyboard commands worked; this is not claimed as a VoiceOver pass or a document-loss defect.

## Final candidate and validation

The native candidate identifies **v0.1.0-alpha.16, build 16, `6af13968089d-dirty`**, on macOS 26.7.3 (25G342), Apple Silicon. Keyboard-only Open reopens the exact 114-byte baseline fixture. Option-Shift-Tab reaches Insert; Down walks through Code block, Local image, Markdown snippet and Horizontal rule without a stuck focus. Tab closes the menu and focuses Find; reopening and Shift-Tab returns to Insert. The saved document remains unchanged and clean; it was closed into a clean untitled buffer after the check.

![Native alpha.16 menu with Horizontal rule focused](screenshots/m4-keyboard-native-menu-2026-11-26.jpg)

[Actual About capture: version, build and dirty source identity](screenshots/m4-keyboard-native-about-2026-11-26.jpg). These are real native captures with disposable content. Earlier README/site screenshots retain their actual alpha.14 identity; this correction changes keyboard eligibility, not the visual design. The alpha.15 private ZIP and its checksum remain unchanged.

Local validation, 26 November 2026:

- Mandatory branch-start `pnpm --dir frontend audit:dependencies`: no known findings, no exceptions, no dependency/lockfile change.
- Existing Insert production-browser check: fails on the uncorrected build at the expected Horizontal rule focus assertion, passes after the selector correction. Extended the existing unit check around the same boundary; no new test suite or speculative syntax cases.
- Strict TypeScript/Vite build passes. `pnpm --dir frontend exec vitest run --coverage --maxWorkers=2`: 554 tests pass, one existing diagnostic skipped; 98.03% lines (2936/2995), 94.38% statements (3579/3792), 88.77% branches (2888/3253), 94.92% functions. `pnpm --dir frontend exec playwright test`: all 170 Chromium checks pass. Commands run with official Node 24.19.0 available on PATH.
- `go test -race -tags 'desktop production' ./...`, matching `go vet`, and root/tool `go mod verify` pass. No new Go coverage figure is inferred from this metadata-only Go change.
- `make desktop-private`, packaged `-smoke` and strict ad-hoc signature verification pass. App-tagged source and the actual application binary scans find no vulnerabilities. The Wails CLI reports zero affected symbols/imported packages and the existing required-module-only GO-2026-5932 (`openpgp` is not imported); no finding is hidden. Existing Vite chunk-size and duplicate `-lobjc` warnings remain.
- All 10 local site tests and explicit allowlist/HTTP smoke pass. Content/link/whitespace checks cover final documentation. SECURITY.md, known limits, dependency inventory and architecture were reviewed: no new network/file/security permission or reporting-policy change is required. Website copy and existing capture labels remain accurate.
- CI is **not run**, because repository Actions is disabled under the owner's spending instruction. The owner authorized commit/push/PR after reviewing these results; the owner later confirmed PR #88 merged. No tag, release or deployment is claimed.

## Accepted scope and remaining boundaries

The owner accepted the scoped result and authorized commit/push/PR on 26 November 2026 ("si perfetto vai"). This records acceptance of the presented result, not an independently observed owner-performed native trial. The owner subsequently confirmed PR #88 merged. Image/snippet/export choosers, recovery/conflict prompts and other native file workflows retain their existing feature-specific evidence; this focused pass does not certify every possible dialog path. VoiceOver, contrast and enlarged text remain deferred. Only reproducible new defects justify additional corrections and targeted regression checks.
