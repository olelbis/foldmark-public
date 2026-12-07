# M3 GFM parser base

## Scope

Merged [PR #18](https://github.com/olelbis/foldmark/pull/18) selected the existing `@codemirror/lang-markdown` package's `markdownLanguage` as the CodeMirror parser base. This parser-only slice added no dependency, file-format conversion, new visual formatting or exported HTML. At that point GFM tables, task markers and strikethrough had parser nodes but remained literal in Visual; later M3 work added their separate controls and previews. Subscript, superscript and emoji syntax included by the upstream language remain outside claimed support unless separately implemented and tested.

The M2 alpha audit, arm64 package and second-Mac download test in issue #12 were independent of this parser-only change. PR #18 did not alter packaging, release notes, licenses or publication settings; its website copy remained unchanged because its user-facing feature set did not expand.

For the current per-construct behavior after later M3 work, use the [support matrix](MARKDOWN_SUPPORT.md). It separates Visual projection from rich output and source preservation; the historical parser-only checks below are not a claim of complete GFM conformance.

## Validation

Local macOS 26.7.1 Apple Silicon checkout, 2026-10-28, before commit:

- All five `testdata/markdown` fixtures compare GFM against the previous strict CommonMark base: syntax node names and spans, visible and hidden decorations, active formatting at every document offset, Enter and Backspace edit results, and exact-source undo/redo.
- A GFM fixture verifies table, task-marker and strikethrough parser nodes and keeps their punctuation literal in Visual mode. A real Chromium test verifies the same constructs survive Visual/Markdown switching and exact `.md` download.
- `pnpm --dir frontend coverage`: 112 tests passed; frontend lines 98.4% (616/626), branches 92.91% (459/494), statements 96.23% (715/743). Browser geometry and CSS are outside Vitest source coverage.
- `pnpm --dir frontend build`: TypeScript and production build passed. The existing large-chunk advisory remains; the JS chunk is 528.49 kB after this change.
- `pnpm --dir frontend smoke`: all 22 Chromium tests passed, including GFM literal rendering and exact-source download.
- `pnpm --dir frontend audit:dependencies`: no known vulnerabilities reported at the high-severity threshold. No dependency or lockfile changed.
- `make desktop` with the pinned Node runtime in `PATH`: production arm64 bundle built. Packaged native `-smoke` passed and `codesign --verify --deep --strict --verbose=2 build/bin/Foldmark.app` passed for local ad-hoc signing. The first build attempt lacked Node in `PATH`; rerunning with the configured runtime succeeded.

The owner opened the local branch build and confirmed the GFM sample behaved as expected before authorizing commit and push. PR #18's first Editor check passed; its first macOS check failed on two newly published `x/net` advisories already present in the previous `main` dependency graph. [PR #19](https://github.com/olelbis/foldmark/pull/19) fixed those dependencies and passed both checks before its merge. After alignment, both [PR #18 CI checks](https://github.com/olelbis/foldmark/pull/18) passed and the PR merged as `4c374a8`. Duckbreast's requested review was still pending at merge. The native smoke validates startup, editing, history and file bridges, but it does not establish visual editing for newly parsed GFM syntax. A downloaded alpha on another Mac remains an M2 release check.
