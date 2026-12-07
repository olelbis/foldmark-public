# M3 nested quote and link boundary — merged alpha.9

**Problem:** In Visual, pressing Quote inside a nested line such as `> > [Guide](https://example.com/old)` removed its outer `>` but inserted a blank line after the parent quote. The resulting source separated the linked line from its parent block: `> Parent\n\n> [Guide](...)`. This changed the intended quote structure even though the link itself was preserved.

**Correction:** Quote still removes one source marker as one Undo step. It adds a separator before the selected line only when that line becomes plain text; a line that retains another `>` remains in the parent quote. The existing separator behavior for removing a single-level quoted line stays in force. No parser, link destination rule, dependency or file format changes.

![Foldmark alpha.9 Visual quote with a linked line inside its parent quote](screenshots/m3-nested-quotes-native-2026-11-20.jpg)

*Native alpha.9/build-9 review on macOS 26.7.1, 20 November 2026, source `91feb68-dirty`; disposable unsaved text. The screenshot shows the linked line after reducing its quote depth, with no blank separator.*

**Evidence:** A focused Visual unit regression checks exact Markdown, link target editing and Undo/Redo. A Chromium regression exercises the toolbar in Visual, inspects source, repeats Undo/Redo, then edits the nested link destination and confirms its parent markers remain intact. Existing single-level quote regression covers the separator still needed when leaving the block. Local checks passed: 518 frontend tests (one existing diagnostic skipped), 97.75% lines / 88.34% branches, 155 Chromium checks, strict TypeScript/Vite build, Go race tests and native-tag coverage (84.8% overall / 90.2% critical statements), vet, both module verifications, plain frontend audit, and native bundle smoke/signature/plist checks. Application and CLI vulnerability scans found no reachable vulnerabilities; the CLI retains one required-module-only finding. Node 24.22.3 differs from the pinned 24.19.0. Details are in the [work log](WORK_LOG.md).

**Merged validation:** [Editor CI](https://github.com/olelbis/foldmark/actions/runs/44813179578) passed 518 frontend tests, 155 Chromium checks, 97.75% lines / 88.34% branches and the plain audit. [macOS CI](https://github.com/olelbis/foldmark/actions/runs/44813179657) passed native smoke and scans; its coverage artifact measures 84.8% overall Go statements and 90.2% critical statements. PR #74 merged as `7f646d4`.

**Native review:** On 20 November 2026 the owner checked the prepared alpha.9 app and confirmed that Quote reduces the linked line from two `>` markers to one without a blank line before it. The agent checked the same path and captured the dated build-labeled screenshot above.

**Scope limit:** This corrects a nested quote boundary with a normal inline link. It does not certify every nested quote/list/link combination or full CommonMark/GFM behavior. No public alpha has been released.
