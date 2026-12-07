# Visual escaped punctuation — alpha.6 review

CommonMark backslash escapes for punctuation already parse as `Escape` nodes and render as literal text in rich output. This M3 slice projects that parsed character without its backslash in Visual; source such as `\*` remains exact in Markdown mode, save and export. The backslash appears while the caret touches the escape, consistent with active syntax reveal.

Selecting the displayed punctuation for copy, cut, drag or replacement includes its hidden backslash. Backspace and Delete remove both source characters as one visible unit. The behavior also applies inside ordinary paragraphs and formatted text; code and unparsed backslashes remain literal. No new escape insertion control or full CommonMark edge-case certification is claimed. Reference links, autolink controls, entities and broader nested quote/link compatibility remain tracked in the [support matrix](MARKDOWN_SUPPORT.md) and [roadmap](../ROADMAP.md).

Focused Visual tests cover projection, active reveal, selection expansion, copy/cut, replacement, Delete/Backspace, source-mode round-trip and Undo/Redo. The Chromium test checks rendered text against exact Markdown source. Local validation on 17 November 2026: 501 frontend tests passed (one existing diagnostic skipped), 97.82% frontend line coverage; 152 Chromium browser checks passed. TypeScript/Vite build, locked audit, Go race tests, `go vet`, both module integrity checks and application/CLI vulnerability scans passed. The CLI scan still reports its known required-module-only advisory without a reachable symbol. `make desktop-smoke` passed on macOS 26.7.1; signature verification passed, and the packaged plist reports product `0.1.0`, build `6`. The local Node runtime is 24.22.1 versus the pinned 24.19.0; the existing large-bundle warning remains.

The change adds no dependency and does not alter `SECURITY.md` or user-facing file limits. The owner confirmed the native display, source preservation, selection, deletion and Undo/Redo. Both PR #70 CI jobs passed: 501 frontend tests, 152 Chromium checks, native smoke and Go scans. Frontend lines measured 97.82%; critical Go statements measured 90.2% (1,034/1,146).

![Native Visual review of escaped punctuation](screenshots/m3-visual-escapes-native-2026-11-17.jpg)

*Disposable unsaved document, macOS 26.7.1, 17 November 2026; alpha.6/build 6, source `48d1527-escapes1-dirty`. This image verifies display only; the subsequent owner acceptance of editing, source preservation and history is recorded above.*
