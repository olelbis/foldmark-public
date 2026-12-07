# M3 list links inside quotes — merged in PR #75

**Problem:** Tab and Shift-Tab recognize `- [Child](url)` as a list item, but refuse `> - [Child](url)`. A writer cannot nest or unnest a linked list item inside a quote with the same controls used in an ordinary list.

**Correction:** The indentation command parses quote ancestors separately from list spaces. It uses a preceding item only at the same quote depth as a parent, moves the selected item and its indented children together, and leaves quote markers and adjacent text untouched. The link destination remains editable. The command stays one Undo step. Plain lists continue to use the same behavior.

![Alpha.10 native Visual list with a linked child and grandchild inside one quote](screenshots/m3-nested-list-links-native-2026-11-23.jpg)

*Native alpha.10/build-10 review on macOS 26.7.1, 23 November 2026, source `4108b975a2aa-dirty`; disposable unsaved text after Tab nested Child and Grandchild.*

**Evidence:** Unit regressions cover a linked child with a grandchild, deeper sibling indentation, quote-depth isolation, source preservation and Undo/Redo. A Chromium test exercises Visual Tab and Shift-Tab, checks exact Markdown and opens the link editor after nesting. Local checks passed: 521 frontend tests (one existing diagnostic skipped), 97.76% lines / 88.41% branches, 156 Chromium checks, strict TypeScript/Vite build, Go race tests and native-tag coverage (84.8% overall / 90.2% critical statements), vet, both module verifications, plain frontend audit, and native bundle smoke/signature/plist checks. The application and CLI vulnerability scans found no reachable vulnerabilities; the CLI retains one required-module-only finding. Node 24.22.3 differs from pinned 24.19.0. Details are in the [work log](WORK_LOG.md).

**Scope limit:** This fixes list indentation inside a quoted block. It does not certify every quote/list/link combination or full CommonMark/GFM behavior. No public alpha has been released.

**Native review and CI:** The agent verified Tab and Shift-Tab in the alpha.10 app using the source shown above. The owner confirmed on 23 November 2026 that the Child Tab behavior works in the native app. [PR #75](https://github.com/olelbis/foldmark/pull/75) merged as `fb3e93f`; both [Editor CI](https://github.com/olelbis/foldmark/actions/runs/45159193594) and [macOS CI](https://github.com/olelbis/foldmark/actions/runs/45159193589) passed. Editor CI reports 521 frontend tests, 156 Chromium checks, 97.76% lines and 88.41% branches. macOS CI reports 84.8% overall and 90.2% critical Go statements, with native smoke passed.
