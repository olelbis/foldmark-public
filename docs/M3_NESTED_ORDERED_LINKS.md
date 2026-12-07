# M3 ordered links in nested quotes — merged in PR #76

**Problem:** An ordered linked item inside two quote levels can use `>>` while its preceding sibling uses `> >`. Both prefixes describe two quote ancestors, but Tab compared their raw bytes and refused to indent the second item. The same comparison could stop carrying its nested child.

**Correction:** The list indentation command compares quote depth when finding the parent and carrying child lines. It still edits only the spaces after each line's original quote prefix. Numbered markers, quote spelling, links, neighboring text and exact Markdown remain unchanged. The indentation is one Undo step; Shift-Tab restores the initial source.

Before Tab on Child:

```md
> > 10. [Parent](https://example.com/parent)
>> 11. [Child](https://example.com/child)
>>     1. [Grandchild](https://example.com/grandchild)
> Tail
```

After Tab:

```md
> > 10. [Parent](https://example.com/parent)
>>     11. [Child](https://example.com/child)
>>         1. [Grandchild](https://example.com/grandchild)
> Tail
```

![Alpha.11 native Visual view after Child and Grandchild were nested](screenshots/m3-nested-ordered-links-native-2026-11-23.jpg)

*Native alpha.11/build-11 review on macOS 26.7.1, 23 November 2026, source `fd7863102360-dirty`; disposable unsaved text after Tab. The original sample was left open in Visual for owner review.*

**Evidence:** A failing-before-fix unit regression covers mixed quote-prefix spelling, numbered marker width, linked Child and Grandchild, exact source and Undo/Redo/Shift-Tab. The prior quote-depth isolation regression remains green. Chromium repeats the complete interaction and checks link editing. Local checks pass: 522 frontend tests (one existing diagnostic skipped), 97.76% lines (2,578/2,637), 88.43% branches (2,570/2,906), 157 Chromium checks, TypeScript/Vite build, Go race/vet/module verification, native-tag race/coverage, plain frontend audit, native package smoke/signature/plist and native Visual/source interaction. Native-tag Go coverage is 84.8% overall (1,053/1,242) and 90.2% critical statements (1,034/1,146). The app and CLI scans find no reachable vulnerabilities; the CLI retains one required-module-only finding. Local Node 24.22.3 differs from pinned 24.19.0, and Vite retains its >500 kB chunk warning. [Work log](WORK_LOG.md).

**Scope limit:** This correction covers equivalent spellings at the same nested quote depth for list indentation. It does not certify every quote/list/link combination, malformed list input or full CommonMark/GFM behavior. No public alpha has been released.

**Native review and CI:** On 23 November 2026 the owner reported that the native behavior appears to work and observed the indentation in Markdown. [PR #76](https://github.com/olelbis/foldmark/pull/76) merged as `8615aa4`; both [Editor CI](https://github.com/olelbis/foldmark/actions/runs/45163185373) and [macOS CI](https://github.com/olelbis/foldmark/actions/runs/45163185611) passed. Editor CI reports 522 frontend tests, 157 Chromium checks, 97.76% lines and 88.43% branches. macOS CI reports 84.8% overall and 90.2% critical Go statements, with native smoke passed.
