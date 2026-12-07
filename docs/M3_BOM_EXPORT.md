# M3 BOM and newline rendering projection

## Merged correction

Merged [PR #66](https://github.com/olelbis/foldmark/pull/66), based on main `928e8b0`, is **`v0.1.0-alpha.3`, build `3`**. It fixes an initial heading exported as paragraph text containing `#` when the Markdown file starts with a UTF-8 BOM and has no recognized front matter.

The shared renderer now calls the existing `normalizeSource` once before parsing: remove only the leading encoding BOM and project CRLF/CR to LF. Every parse offset and text slice uses that same local projection. The original document string, file identity, bytes, dirty state and history remain separate. Interior BOM characters remain content. This matches the existing editor parsing convention and the metadata parser's normalized input.

HTML export, Copy formatted and the HTML passed to PDF all use this renderer. Generated copies can normalize line endings; they are not a byte-identical source serialization. Recognized metadata still becomes a header and provenance; unsupported metadata remains ordinary Markdown rather than YAML. Existing image/link safety and the email mailto correction remain in place. No new parser, dependency, CSS, storage or native rendering path.

## Automated evidence on 16 November 2026

- **43 added cases:** six renderer BOM/newline combinations, one interior-BOM/inert-text case and 36 native-frontend combinations of HTML/PDF-input/formatted copy × BOM/no-BOM × metadata/no-metadata × LF/CRLF/CR. They verify heading levels, Unicode, formatted text, reference offsets, mailto destinations, metadata, exact raw source, unchanged dirty/selection state, no Save call and Undo.
- **18 cases fail before the runtime correction** with the finalized test setup. Initial selection assertions incorrectly placed the caret on a hidden heading marker, where focusing intentionally adjusts it. The test now uses a visible text position; no runtime caret behavior was changed.
- Final frontend: **490 passed**, one existing diagnostic skipped. Coverage: **97.83% lines (2,481/2,536)**, 94.18% statements, 88.45% branches, 94.23% functions; unchanged gates. Full **151 Chromium** production smoke tests, strict TypeScript/Vite build and locked audit pass.
- Production-tag Go race/vet and root/tools module integrity pass: **85.3% overall statements (1,052/1,233)** and **90.3% critical (1,033/1,144)**. Version/plist metadata checks pass for alpha.3/build 3; product version stays `0.1.0`.
- Application and Wails CLI scans report no reachable findings. The CLI retains its already triaged required-module-only advisory. Local Node 24.22.1 differs from pinned 24.19.0; pnpm 11.25.0 and Go 1.27.4 match. Existing engine and >500 kB bundle warnings remain.

Commands: `pnpm --dir frontend coverage`, `build`, `audit:dependencies`, `smoke`; production-tag `go test -race -tags 'desktop production' -coverprofile=go-desktop-coverage.out ./...` and `go vet -tags 'desktop production' ./...` with macOS 13.0 CGO deployment flags; both module verifications and application/Wails-binary `govulncheck`. Baseline uses the same finalized focused tests with only the renderer normalization removed, then restores the correction.

## Native evidence

`make desktop-smoke BUILD_REVISION=928e8b0-bom1` and strict signature verification pass. The actual packaged plist reports product `0.1.0`, build `3`. Native About shows `v0.1.0-alpha.3`, `Build 3 (928e8b0-bom1-dirty)`.

The real macOS 26.7.1 app opens disposable 102-byte BOM/CRLF Markdown with `# Café 🦊`, a formatted paragraph/email and `## Follow-up`. Native HTML contains H1/H2 elements, strong text, the correct mailto destination and alpha.3/build-3 provenance. Native PDF extraction and the rendered one-page inspection confirm headings without literal `#`, Unicode, body and unclipped footer. The original source bytes remain exact and the app stays clean. Copy formatted is acknowledged by the native bridge; its content semantics are checked by the integration tests, not a new Outlook/Teams paste acceptance. No mail client opened or message sent. These are agent-run checks, not owner-performed acceptance.

![Native About for alpha.3 and build 3](screenshots/internal-alpha3-about-2026-11-16.jpg)

*Real native capture on 16 November 2026, review build `928e8b0-bom1-dirty`.*

![One-page output from the native BOM review PDF](screenshots/m3-bom-native-output-2026-11-16.png)

*Rendered from the real native export with Poppler, not a recreated layout. Disposable BOM/CRLF input, macOS 26.7.1, `v0.1.0-alpha.3` build `3`, 16 November 2026.*

Documentation/site validation: all 10 site-tool tests, allowlisted staging/reference checks, localhost HTTP smoke, 266 local Markdown link targets (literal code examples excluded), image-format checks and `git diff --check` pass.

## Status and limits

The owner explicitly authorized implementation commit/push, PR creation and duckbreast review request on 16 November 2026. Both final CI checks passed; the owner merged head `bc4b173` as `4ec200b`. Historical PR #66 CI: [Editor](https://github.com/olelbis/foldmark/actions/runs/43939082259) confirms 490 tests, 151 browser checks, 97.83% lines and 88.45% branches; [desktop](https://github.com/olelbis/foldmark/actions/runs/43939082242) confirms 90.3% critical Go statements (1,033/1,144). The current README badges link PR #72 CI. Site source and dated editor screenshots remain representative; the About capture was refreshed for the version bump. No tag, release or public deployment.

At the time of PR #66, final native PDFs still omitted link annotations and multiline indented-code output gained blank lines. Those separate defects were later fixed in [PR #68](M3_PDF_LINKS.md) and [PR #67](M3_INDENTED_CODE_EXPORT.md). This BOM normalization alone does not claim general CommonMark/GFM conformance. [Support matrix](MARKDOWN_SUPPORT.md) · [Version policy](RELEASES.md#internal-development-versions).
