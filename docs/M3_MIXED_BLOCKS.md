# M3 mixed block commands

## Scope

[PR #41](https://github.com/olelbis/foldmark/pull/41) addresses the source-preservation defects from the Visual scratch review. Changing a Setext heading to Paragraph removes its underline; choosing an ATX heading replaces the Setext underline instead of leaving it behind. The owner chose block conversion: Titolo on an existing quote or list item removes its block marker and makes that line a heading, preserving neighboring lines. Bullet/Numbered now applies to each nonblank line in a selected range as one undoable edit, preserving lines outside the selection and existing quote prefixes.

The Setext and multi-line-list regressions were red before the edits and green afterward. Quote/list conversion, nested items and Undo have focused tests. The final full frontend suite passed 343 tests with one diagnostic skipped (98.13% lines, 94.74% statements, 88.97% branches). TypeScript, production build, 82 browser smoke cases and packaged native smoke passed. On 2026-11-06, the owner confirmed all four native checks: Setext-to-Paragraph, quote-to-heading, task-to-heading, and multi-line Bullet with Undo. No sample was saved.

## Remaining work

Enter across mixed block and inline styles is tracked separately; its [focused review](M3_MIXED_ENTER.md) passed the native owner check and merged in PR #42. PR #41 merged on 2026-11-06; neither correction has been released.
