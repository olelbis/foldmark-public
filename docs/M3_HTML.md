# M3 HTML rendering and native export

## Scope

`frontend/src/editor/html.ts` renders a Markdown string through the existing GFM parser into a read-only HTML fragment. The `.md` source remains authoritative; rendering does not edit the document, history, or native file state. Merged PR #52 (private archive) adds standalone HTML, PR #53 (private archive) adds formatted copy, and PR #56 (private archive) adds PDF export. No release or public site is published.

The fragment represents headings, paragraphs, emphasis, links, blockquotes, nested lists, task markers, tables and alignment, code, horizontal rules and line breaks. It escapes text, attributes, code, raw HTML and metadata. Unsafe link destinations become text with a warning. Raw HTML remains visible as escaped text. The footer identifies the originating filename, version and date. Unsupported blocks remain visible and are reported in `warnings`.

An `ImageResolver` accepts only document-relative paths and inert PNG, JPEG, GIF or WebP bytes. The renderer embeds those bytes as data URLs; missing, blocked or invalid images become visible placeholders with warnings. It does not read the filesystem. Merged PR #45 (private archive) added native image access for Visual previews, and merged PR #48 (private archive) adapted it for HTML. App Sandbox validation for a Store build remains open. SVG is excluded because it can contain active content.

## Validation and limits

Local macOS 26.7.1 Apple Silicon checkout, 2026-10-28, before commit:

- `pnpm --dir frontend coverage`: 121 tests pass across 13 files; 98.42% frontend line coverage overall and 98.54% for `html.ts`.
- `pnpm --dir frontend build`: TypeScript and Vite build passed at the time; the existing 500 kB chunk warning remained. This was before the renderer was connected to native export commands.
- `pnpm --dir frontend smoke`: 22 Chromium tests pass against the unchanged editor UI.
- `pnpm --dir frontend audit:dependencies`: no known high-severity findings. No dependency or lockfile changed.

The focused tests cover structure, alignment, nested lists, links, unsafe and disguised URLs, raw HTML, code, entity text, source metadata, image embedding, blocked path traversal, invalid image formats and resolver failures. Both PR #20 CI checks (private archive) passed before merge as `50bd7d6`; duckbreast's requested review remained pending at merge. The owner tried the temporary local preview and reported it OK; the preview server and file were removed afterward.

At the time of PR #20, the fragment was only a foundation for later formatted copy and HTML/PDF export. It was not a standalone HTML document, a visual editing implementation, or an exact GFM conformance claim. Local images are embedded only when a trusted resolver supplies their bytes. Reference labels, entity display and unusual Markdown constructs still need representative fixture coverage.

## Native image bridge follow-up

Merged PR #48 adds `frontend/src/ui/native-html.ts`. It adapts the existing chooser-bound `ResolveImage` data URL to the renderer's byte-and-MIME contract. The renderer first rejects unsafe Markdown paths; Go opens each remaining component beneath the selected document folder, rejects symlinks and unsupported content, and limits raster files to 8 MiB. The adapter accepts only PNG, JPEG, GIF and WebP base64 within the same bound. The renderer checks the byte signature again before embedding. Missing, rejected or unreadable images stay visible as placeholders with warnings. The Markdown source and its generated-from footer remain intact.

The PR #48 packaged smoke imported a disposable PNG, rendered it through the real native bridge, and checked the embedded image, a missing-image placeholder, escaped raw HTML, footer provenance and unchanged Markdown source. Focused tests also covered a percent-encoded space, blocked traversal, an SVG response, invalid PNG bytes and a bridge error. Local results: 365 frontend tests passed with 97.68% line coverage; 83 production Chromium smoke tests, TypeScript check, Vite build and dependency audit passed. The Go 1.27.4 `.app` built and its native smoke passed on macOS 26.7.1 with disposable files. App Sandbox file access for a Store build remains a separate acceptance check.

The first two PR #48 Linux browser-smoke attempts stopped before running Playwright: `apt` could not resolve the hosted runner's Ubuntu archive mirror while `--with-deps` tried to install optional fonts. A workflow-only follow-up downloads Chromium without invoking `apt` and runs the same smoke suite. Final Editor CI (private archive) passed 365 frontend tests at 97.68% line coverage, 83 browser smoke checks, 89.7% Go statement coverage and the vulnerability scan. Final macOS CI (private archive) passed the packaged native smoke. The owner merged the PR; no release includes it yet.

## Standalone export

The template review for merged PR #62 exposed an export mismatch: PDF consumed the limited front matter profile, but HTML displayed its fields as body text. The merged fix routes HTML export and formatted copying through the same metadata parser. Valid title/version/author/date/responsible fields become the metadata header and provenance, including BOM-prefixed LF/CRLF/CR templates; the Markdown source remains unchanged. The current native HTML/PDF sample shows the supported fields and the saved copy’s filename/version without raw metadata in the body. The owner confirmed native template/snippet creation, Undo/Redo and Save on 2026-11-16; all three final PR #62 CI checks passed before merge. [Template/snippet scope and evidence](M3_TEMPLATES.md).

PR #52 connects a native **Export HTML…** button and File menu action to the existing renderer. The page has local styles, a restrictive content security policy, embedded raster images, visible labels on fenced code with a language, a generated-from footer with source basename, app version/build and export date, and no script or external asset dependency. The chooser supplies the destination; Go writes a temporary sibling and renames it after a complete write. Existing HTML requires an explicit Replace choice; cancellation and errors leave the old export and the Markdown source intact. The export does not mark the `.md` as saved, change its native identity or add an undo step. Missing/blocked images and unsupported constructs stay visible with warnings in the app.

The export is limited to 48 MiB of UTF-8 HTML and `.html` destinations. Multiple embedded images may reach that bound. It is a static HTML copy, not an editable Foldmark document or a guarantee of exact GFM conformance. The HTML footer includes filename, development build and export date. Limited front-matter metadata in the PDF header/footer was added separately in PR #56 (private archive); the user-owned template/snippet workflow merged in PR #62 with [separate evidence](M3_TEMPLATES.md). App Sandbox file access for Store distribution remains to be verified. The owner accepted the native HTML export sample and all three PR #52 CI checks passed before merge.

Local checks before PR #52 on macOS 26.7.1: 368 frontend tests pass with 97.65% line coverage; 83 production Chromium smoke checks, TypeScript check, Vite build, Go race tests, vet, 10 site tests and module integrity pass. The untagged Go coverage is 89.36% overall and 90.88% in appserver/documents/recovery. The exact macOS CI command, `go test -race -tags 'desktop production'`, passes with 85.40% overall and 90.01% in its critical appserver/desktop/documents/recovery scope after targeted export safety tests. The locally signed `.app` builds and its packaged smoke passes. Frontend audit and application `govulncheck` find no known vulnerabilities. The separate Wails CLI scan finds no reachable vulnerability, but reports module-only [GO-2026-5932](https://pkg.go.dev/vuln/GO-2026-5932) in `x/crypto/openpgp`, which the CLI does not call. No dependency changed in this work. On 2026-11-11 the owner accepted the disposable native export after checking Unicode, table, local image, missing-image placeholder, provenance footer, visible `GO` code label and task-list layout in the browser. The two content warnings are expected from the deliberately missing image and inert raw HTML.

PR #50 was closed without merge after the GitHub Actions incident: its macOS workflow ended in `startup_failure`, the Editor artifact upload received HTML instead of JSON, and the later runs stayed queued without jobs. PR #52 (private archive) used the same source commit and passed all three checks. Editor CI (private archive) reported 368 frontend tests, 97.65% line coverage, 83 browser smoke checks, 89.4% untagged Go statement coverage and a clean application vulnerability scan. macOS CI (private archive) reported 85.4% tagged Go statement coverage, passed native smoke and verified the packaged app signature. Site CI (private archive) passed before the owner merged #52 on 2026-11-12.


## Shared syntax limitations

The [current support matrix](MARKDOWN_SUPPORT.md) separates rich rendering from Visual editing and exact-source preservation. The baseline 2026-11-16 audit found an angle-email destination defect and extra blank lines in multiline indented code. The [email correction](M3_EMAIL_AUTOLINKS.md) merged in PR #64 and adds `mailto:` in the shared renderer; bare email remains plain text. The [BOM correction](M3_BOM_EXPORT.md) merged in PR #66, and the [indented-code layout correction](M3_INDENTED_CODE_EXPORT.md) merged in PR #67. Footnote-like definitions can resolve as ordinary reference links rather than semantic footnotes. The remaining limits apply to the shared content before PDF pagination or destination-app clipboard styling.


Merged alpha.17 exposes this existing action as **Export → HTML…**; the native File menu and ⇧⌘E remain. Renderer/write/unsaved behavior is unchanged. [UI scope and checks](M4_APP_MENUS.md).
