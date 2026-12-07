# M3 supported-construct preservation fixture — merged in PR #77

The [disposable fixture](../testdata/preservation/supported-constructs.md) brings the source forms marked as supported in the [Markdown matrix](MARKDOWN_SUPPORT.md) into one document. It supplements the six existing source fixtures for BOM, mixed line endings, normalization and unsupported syntax.

| Source area | Included examples |
| --- | --- |
| Blocks | ATX and Setext headings, paragraphs, blank lines, two quote levels, bullets, ordered lists, checked/unchecked tasks, thematic break, fenced and indented code, aligned GFM table |
| Inline | Emphasis, strong and combined formatting, inline code, strikethrough, escaped punctuation, named/numeric entities, soft and backslash hard breaks |
| Links and images | Inline, full/collapsed/shortcut reference links, angle web/email autolinks, bare web autolinks, inline and reference images |
| Source-only or inert content | Supported front-matter scalars plus an unknown field, raw HTML text and a relative image path to a repository asset |

The image target exists in the repository. This fixture checks that its Markdown reference survives; it does not claim that every import environment resolves or renders it. Existing focused tests cover two-space hard breaks, BOM/CRLF/CR behavior, individual editing controls and safe rich output.

**Checks:** The unit test loads the fixture as UTF-8, creates a Visual editor state, compares the raw bytes before and after an isolated edit, and exercises Undo/Redo. The Chromium test opens the real file, switches Visual/Markdown, downloads an unchanged byte-identical copy, edits only the final plain line, downloads the exact expected result, and verifies Undo/Redo. The fixture is separate from the historical CommonMark-versus-GFM parity fixtures because its GFM constructs are expected to parse differently.

Local validation on 23 November 2026: 523 frontend tests pass (one existing diagnostic skipped), 97.76% lines (2,578/2,637) and 88.47% branches (2,571/2,906); 158 Chromium checks pass. Strict TypeScript/Vite build and plain frontend audit pass. Node 24.22.3 differs from pinned 24.19.0; the existing Vite >500 kB chunk warning remains. [Editor CI](https://github.com/olelbis/foldmark/actions/runs/45171022671) confirms 523 frontend tests, 158 Chromium checks, 97.76% lines and 88.47% branches; [macOS CI](https://github.com/olelbis/foldmark/actions/runs/45171022530) passes native smoke and scans and measures 84.8% overall / 90.2% critical Go statements. [PR #77](https://github.com/olelbis/foldmark/pull/77) merged as `652fb33`. See the [work log](WORK_LOG.md).

**Boundary:** This is evidence for source preservation through the tested no-op, mode-switch, download, local-edit and history paths. It is not a CommonMark/GFM conformance run, complete Visual interaction matrix, rendered-output comparison, native app acceptance or downloaded-app test. No application code, dependency, package version or public site content changes in this task.
