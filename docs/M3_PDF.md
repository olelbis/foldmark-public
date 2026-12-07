# PDF export (M3 development app)

`Export PDF…` uses the same safe HTML fragment and document-relative raster resolver as `Export HTML…`. A separate, script-disabled WebKit view paginates that content to an A4 PDF. The native chooser selects the destination; replacement requires confirmation. Rendering and writing failures leave an existing PDF and the Markdown document unchanged. The command does not save the `.md`, change its path, or add an Undo step.

Simple front matter at the start of the file may provide `title`, `version`, `author`, `date`, and `responsible` as single-line scalar fields. The PDF shows those fields in its header and includes the source filename, document version, Foldmark build, and export date in its footer. This limited profile is designed for later user-owned templates; it is not a general YAML parser. Unknown or complex front matter remains visible as Markdown instead of being silently discarded. The original source bytes remain untouched.

Local raster images are embedded as data URLs. Missing images and unsupported Markdown produce the same visible content warnings as HTML export. Links remain web/mail or document-relative URLs under the renderer's existing safety rules; document HTML is escaped and scripts are disabled in the print view. The PDF is a read-only copy, not a replacement for the `.md`.

Local native review on macOS 26.7.1: a disposable 8.2 KB Markdown document exported to an 8-page A4 PDF. The owner selected 10 px as the PDF text default after comparing it at the same zoom with larger versions; HTML export is unaffected. Pages 1 and 8 were rendered and inspected: metadata header, Unicode, quote, task items, table, fenced code, local Kori image, missing-image notice, inert raw HTML and provenance footer are visible. Each page is captured separately to avoid hidden duplicate text at page boundaries. Text extraction found all 100 numbered sections exactly once, and the PDF contains no JavaScript. The document remained open in Foldmark. Cancelling the destination chooser and declining replacement after both native confirmations preserved the PDF and Markdown byte-for-byte. The locally signed development build uses revision `pdf-local`. Final automated checks before the 10 px CSS adjustment: 388 frontend tests, 83 Chromium smoke tests, Go race/vet and desktop-tag tests, 10 site tests; frontend line coverage 97.75%. `govulncheck` for desktop/production and the frontend dependency audit found no known vulnerabilities.

![First page of a native PDF exported by the locally signed pdf-local development build](screenshots/m3-pdf-native-output-2026-11-13.png)

The owner accepted the 10 px PDF size. The remaining page cuts were checked by exact text extraction across all pages; additional page-by-page visual review on a real runbook remains useful before release. Sandbox Store access and release packaging are separate gates.

[PR #56](https://github.com/olelbis/foldmark/pull/56) merged after all three final CI checks passed. The first macOS run failed the 90% critical Go coverage gate; PDF cancellation, invalid input, unsafe destination and replacement tests restored coverage without changing the threshold.


## Template/snippet metadata alignment (PR #62)

Merged [PR #62](https://github.com/olelbis/foldmark/pull/62), documented in the [template/snippet guide](M3_TEMPLATES.md), applies the existing metadata profile consistently to HTML and formatted copying as well as PDF, and recognizes BOM-prefixed LF/CRLF/CR source. Native review verifies a saved template copy plus snippet in one PDF page with its five metadata fields and source/version footer. Source bytes remain authoritative; the owner confirmed native template/snippet creation, Undo/Redo and Save on 2026-11-16; all three final PR #62 CI checks passed before merge.


## Shared syntax limitations

The [current support matrix](MARKDOWN_SUPPORT.md) separates rich rendering from Visual editing and exact-source preservation. The baseline 2026-11-16 audit found an angle-email destination defect and extra blank lines in multiline indented code. The [email correction](M3_EMAIL_AUTOLINKS.md) merged in PR #64 and adds `mailto:` in the shared renderer; bare email remains plain text. The merged [BOM correction](M3_BOM_EXPORT.md), alpha.3/build 3, normalizes the rendering projection, and merged [indented-code correction](M3_INDENTED_CODE_EXPORT.md), alpha.4/build 4, preserves code-line spacing. Footnote-like definitions can resolve as ordinary reference links rather than semantic footnotes. These limits apply to the shared content before PDF pagination or destination-app clipboard styling.

The earlier native email review sample had no link annotations despite correct HTML. Merged [PR #68](https://github.com/olelbis/foldmark/pull/68) restores safe external web/mail URI annotations in the composed document; document-relative links remain non-clickable in a separately saved PDF. [Evidence](M3_PDF_LINKS.md).


Merged alpha.17 exposes this existing action as **Export → PDF…**; the native File menu and ⇧⌘P remain. Rendering and file-safety rules are unchanged. [UI scope and checks](M4_APP_MENUS.md).
