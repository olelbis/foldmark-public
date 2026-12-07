# M3 quote and inline-link controls

## Scope

The local development app now offers a **Quote** toolbar button and an **Insert or edit link** button with ⌘K. Quote toggles one marker across the selected lines in one undo step and leaves an already quoted line alone when adding a quote to a mixed selection. Markdown can treat a following unmarked line as part of a quote, so the command inserts a blank separator when needed to keep an adjacent unselected line outside it. The link button uses a flat, monochrome icon. Its form keeps the editor selection while it takes focus, inserts a selected label or edits an existing inline link, and rejects unsafe or malformed destinations. It supports web, email and relative destinations.

In Visual mode, inline-link punctuation and destination are hidden while the label remains visible and styled. Markdown mode shows the exact source. Spaces and line breaks next to an inline link, whole-link copy/drag, and undo/redo preserve the source. Later [reference-link editing](M3_REFERENCE_LINKS.md) keeps reference syntax literal in Visual and edits one use plus its shared destination in Markdown. Later [autolink editing](M3_AUTOLINKS.md) styles parser-recognized angle/bare addresses in Visual and edits them through the same ⌘K form. The [support matrix](MARKDOWN_SUPPORT.md) distinguishes these cases and rich output; full GFM compatibility is not claimed. [Task-list controls](M3_TASKS.md) were implemented separately and have since merged. The form does not follow or open links.

## Owner native check

Open `build/bin/Foldmark.app` with a disposable document. In Visual, select plain words and insert a link through the toolbar; Markdown mode should contain `[words](https://example.com/new)` while Visual shows only the styled words. Click an existing inline link and change its destination through the toolbar or ⌘K. Select two quoted lines and toggle Quote off/on, then inspect the source and undo/redo. Remove Quote from the second line, delete the new blank separator with Backspace, and click Quote again on that line: one click must restore the separator and leave only the first line quoted. Insert a space or line break immediately before and after a link: Visual must not reveal stray punctuation or damage the destination. The owner confirmed the Backspace/one-click quote regression fixed in the local native build. The other interaction cases have automated coverage; this is not downloaded-alpha acceptance evidence.

## Validation and limits

Local Apple Silicon macOS 26.7.1 development branch, 2026-10-28, before commit:

- `pnpm --dir frontend coverage`: 131 tests pass in 13 files; 97.93% frontend line coverage overall.
- `pnpm --dir frontend build`: passes with the existing 500 kB chunk warning.
- `pnpm --dir frontend smoke`: 30 Chromium tests pass, including quote/link flow, whitespace/newline boundaries, the adjacent-line regression and the Backspace/lazy-quote case.
- `pnpm --dir frontend audit:dependencies`: no known high-severity findings; no dependency or lockfile change.
- `make desktop`, native `-smoke`, and `codesign --verify --deep --strict`: pass for local build `bac6eb20e7ca-dirty`.
- Site publishing-boundary suite: 9 tests pass, and the staged HTTP artifact passes its smoke check.

The owner confirmed the native Backspace/one-click quote fix and merged [PR #21](https://github.com/olelbis/foldmark/pull/21) as `c576e74`. This report does not record a CI result or a downloaded-alpha test. The [Visual](screenshots/m3-controls-visual-2026-10-28.jpg) and [Markdown](screenshots/m3-controls-markdown-2026-10-28.jpg) screenshots in the README and website show the real disposable-document native build, not a downloadable alpha.
