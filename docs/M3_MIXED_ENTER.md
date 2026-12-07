# M3 mixed-style Enter review

**Status:** [PR #42](https://github.com/olelbis/foldmark/pull/42) merged on 2026-11-06 after the owner native check; no release is claimed.

## Behavior

In Visual mode, Enter inside a formatted word closes the active inline style on the first line and reopens it on the next. Headings, quotes, bullets and tasks retain their existing block behavior. A completed task continues as an unchecked task. The previous handler repeated an ordered marker when the split occurred inside formatted text; it now increments the number while preserving the `.` or `)` delimiter and any quote or indentation prefix. For example:

```markdown
1. *Italic* and **bold text**
```

becomes:

```markdown
1. *Italic* and **bold**
2. **text**
```

This focused correction does not change ordinary Enter, source-mode editing, the hard-break command, or general list renumbering after other edits. Broader nested-list compatibility remains open in the [syntax matrix](MARKDOWN_SUPPORT.md).

## Evidence and limits

- The ordered-list regression was red before the fix and green afterward. Ten new unit cases cover heading, quote, task, ordered and nested ordered items, combined emphasis, touching styles, and exact BOM/CRLF Undo/Redo. The full frontend suite passed 353 tests with one diagnostic skipped; coverage was 98.13% of lines, 94.74% of statements and 88.99% of branches. TypeScript and the production build passed.
- All 82 production Chromium smoke tests passed. The existing large-chunk advisory remains; this change adds no dependency or new UI control.
- The arm64 macOS 26.7.1 development bundle compiled and its packaged native smoke passed. In the real app, the owner tested ordered and quoted ordered items, a task, source output and Undo/Redo on a disposable file, and confirmed the result. The sample was not saved. This is not a downloaded alpha or another-mac compatibility check.
- The README coverage badges still cite the verified PR #37 CI run. Local coverage above is not presented as a later CI result.

## Documentation review

The accompanying review checked the current README, roadmap, changelog, syntax matrix, architecture and M3 guides, plus local Markdown link targets and website status. Historical branch reports retain their dated measurements. Stale present-tense claims about merged branches, the current strikethrough state and HTML rendering were corrected; the site needs no new image or control copy for this behavior-only change. Publication and release gates remain unchanged.
