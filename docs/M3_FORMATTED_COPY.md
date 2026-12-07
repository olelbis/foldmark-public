# M3 formatted copy

## Scope

The native **Copy formatted** command shares the read-only GFM-to-HTML renderer with Export HTML. It places `text/html` and `text/plain` representations in one macOS pasteboard item. The HTML has inline styles for headings, links, quotations, code, tables and the generated-from footer, because mail and chat editors commonly discard page stylesheets. Task checkboxes become visible check glyphs for destinations that discard disabled form controls. Verified local raster images remain embedded data URLs; unavailable images and unsupported content retain the renderer's visible placeholders and warnings.

The command copies the whole current document, including unsaved edits. It does not save, change, or move the Markdown original and does not create a new file. The browser preview retains its normal Markdown copy behavior; this command is native-only. There is no new runtime dependency.

## Safety and limits

- Raw document HTML remains escaped and inert. Only the existing safe renderer supplies the clipboard fragment. External links follow the renderer's URL policy; relative images use the native document-rooted resolver.
- The native method rejects missing representations and a combined payload over 32 MiB. A rejected pasteboard write surfaces an error rather than claiming success.
- Rich-text destinations differ in their handling of HTML, data URL images, nested lists and tables. The owner verified the two target destinations, Outlook and Teams.
- Keep the semantic `<pre><code>` block in the clipboard. Outlook may drop its background; wrapping code in a presentational table merged it with the preceding data table in Teams, while a paragraph replacement degraded both editors. The source code and literal line breaks take priority over an identical code-panel color in every destination.
- Copying sensitive content is an explicit user action. The planned pre-share content check is separate roadmap work.

## Local evidence

- Frontend tests cover inline styles, task state, plain-text fallback, renderer use, embedded image, inert raw HTML, source preservation and Undo after copy.
- Go tests cover payload validation, preservation of both representations through the native bridge, error propagation and recovered-file identity. The pasteboard uses the macOS AppKit API directly and carries rich and plain representations in one item.
- A locally signed development build on macOS 26.7.1 copied the disposable runbook into TextEdit rich text. Heading, bold, link, nested list, task states, table, code label, embedded Kori image, provenance footer and Unicode survived. The first paste exposed UTF-8 mojibake; adding an explicit charset to the HTML payload fixed it in a second native paste.
- The owner checked Outlook and Teams during native review. The restored semantic code block kept the document structure readable and Teams created a native code panel. Outlook kept monospaced code but dropped its background; Teams left its language selector at Plain Text while retaining the separate `go` label. Experiments to force a colored panel caused target-specific regressions and were reverted. SharePoint was removed from the owner-selected requirements on 24 November 2026; it is not an outstanding acceptance gate.
- An external review proposed two low-impact style experiments: `background-color` on `<pre><code>` and a shaded `<span>` inside `<code>`. The owner compared both in Outlook and Teams: neither improved Outlook or changed Teams. Both experiments were reverted, leaving the original semantic block. A separate Outlook-specific clipboard command would require a product decision and is not part of this slice.
- The final PR #53 head passed all three CI checks: prototype Go coverage 90.2% statements, frontend coverage 97.69% lines, and macOS critical-package coverage 90.30% statements. The macOS runner also passed the native bundle and smoke checks. [Prototype run](https://github.com/olelbis/foldmark/actions/runs/43226352684) · [macOS run](https://github.com/olelbis/foldmark/actions/runs/43226352686).


## Shared syntax limitations

The [current support matrix](MARKDOWN_SUPPORT.md) separates rich rendering from Visual editing and exact-source preservation. The baseline 2026-11-16 audit found an angle-email destination defect and extra blank lines in multiline indented code. The [email correction](M3_EMAIL_AUTOLINKS.md) merged in PR #64 and adds `mailto:` in the shared renderer; bare email remains plain text. The [BOM correction](M3_BOM_EXPORT.md) merged in PR #66, and the [indented-code layout correction](M3_INDENTED_CODE_EXPORT.md) merged in PR #67. Footnote-like definitions can resolve as ordinary reference links rather than semantic footnotes. The remaining limits apply to the shared content before PDF pagination or destination-app clipboard styling.
