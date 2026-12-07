# Visual syntax reveal review (started locally, 2026-10-30)

## Decision

**Merged in PR #29; unreleased.** The editor reveals the inline construct touched
by the caret or selection and hides it again on departure. The local integrity
follow-up below passes all 17 reviewer assertions, 2,000 generated reveal
sequences, and the complete updated Chromium smoke suite. On 25 November 2026 the owner confirmed Japanese Romaji conversion in Visual.
[PR #82](https://github.com/olelbis/foldmark/pull/82) records the Markdown and Undo/Redo checks. The co-creator's review remains open. The owner merged
[PR #29](https://github.com/olelbis/foldmark/pull/29) after all three CI checks passed; no release was published.

After trying the isolated native build on 2026-10-30, the owner explicitly
preferred the reveal interaction to the previous Visual editor. The merged
editor now uses reveal-at-caret as its current interaction.
The owner deferred formal performance sign-off to the final gate before the
first stable release, with no date assigned. Editing correctness and usable
interaction remain alpha/prerelease requirements.

PR #29 changed the Visual projection and local editor input, formatting,
source mapping, and task handlers; it adds executable review, property, browser,
and measurement tests. Go, storage, export, and dependencies are unchanged;
the local site preview and documentation show labeled development-build screenshots.
Existing unit tests now assert the new reveal/BOM contract. The reviewer's
scratch cases are preserved as 17 isolated, source-asserting tests.

## Local integrity follow-up

The owner preferred the reveal interaction and asked for an integrity pass in
this isolated branch before review publication. The work addresses paired inline
deletion, block-prefix caret safety, whitespace and nested-style edges, quote
joins, inline command overlap, unchanged percent-escaped link destinations,
BOM preservation, and read-only task checkboxes. It adds no dependency.

| Check after integrity work | Local result |
| --- | --- |
| Explicit reviewer assertions | 17/17 pass |
| Seeded property sequences | Reveal: 0/2,000 failures; always-hidden model with shared integrity edits: 2/2,000 |
| Frontend suite, property enabled | 243 pass, 1 benchmark skipped; no failures |
| Frontend coverage, rerun after browser and nested-style fixes | 97.74% lines, 88.49% branches, 94.53% statements |
| State-only edit, 500 KiB | Reveal: 38.59 ms LF, 34.70 ms CRLF median; target: under 16 ms |
| Focused production Chromium smoke | 2/2 pass: mixed quote Backspace and active syntax reveal |
| Sidebar jump regression and layout smoke | 2/2 pass; caret collapses on first/last document line |
| Complete production Chromium smoke after updating old display assertions | 69/69 pass; Markdown, selection, and Undo assertions are reached |
| PR #29 CI after Linux smoke selection fix | 243 frontend tests passed, 67/69 then 69/69 production Chromium smoke passed on rerun; 92.4% Go statement and 97.74% frontend line coverage; macOS shell and site checks passed |
| Production frontend build and strict TypeScript check | Pass; existing large-chunk warning remains |
| Native macOS disposable-file smoke and bundle signature verification | Pass on the newly built local app |
| Native 500 KiB typing probe | 12 automated keys: ~100 ms median in Visual, ~24 ms in Markdown; empty Visual ~17 ms |
| `input.ts` lines; editor modules excluding tests | 923; 2,256 |

The 2026-10-31 benchmark uses five edits per cell in Node 24.19.0 / Vitest
5.0.5. Reveal medians were 8.96/6.89 ms at 100 KiB, 38.59/34.70 ms at
500 KiB, and 137.70/128.12 ms at 1.9 MiB (LF/CRLF). Forty isolated 1.9 MiB
LF edits still retained 40 full raw-source strings in Undo history. This is
state-only timing, not a native WebView frame measurement. The proposed 16 ms
spike threshold was not met; it is retained as diagnostic evidence rather than
an alpha or merge gate. [The roadmap](../ROADMAP.md) now places the formal
performance review immediately before the first stable release.

A local native probe on 2026-10-31 opened a disposable 511,983-byte Markdown
file in Foldmark.app and sent 12 individual `pressKey` calls. Median call time
was 99.7 ms in Visual at a list item; the same automation measured 17.1 ms in
an empty Visual document and 24.2 ms in Markdown on the large file. Each call
includes computer-use and OS input overhead, and the caret positions differed
between the two modes. These figures are a comparative interaction check, not
an instrumented frame-time benchmark. The typed changes were discarded and
the original temporary file was reopened unchanged.

The owner reports that the native editor feels responsive at this size, so
the timing probe is not evidence of a noticeable delay in their workflow.
The apparent arrow-key bug was traced to the **sidebar jump buttons**: they
scrolled the pane without moving the CodeMirror caret. After a jump, clicking
styled text could extend the stale selection over much of the document and
reveal syntax throughout that range. The buttons now collapse the selection,
move the caret to the first or last document line, focus the editor, and
scroll to that edge. A separate local macOS build with the same 500 KiB file
showed no extended selection after first bold → sidebar Down → last bold →
sidebar Up; the owner repeated that sequence and confirmed the fix. The
standard keyboard Up/Down behavior was not changed. Full frontend unit tests
pass (243), as do the focused browser jump and layout checks.

The complete Chromium suite exposed a real adjacent nested-style deletion bug:
the third Backspace after joining `> *re*` and `> **mi**` could leave orphan
asterisks. The inline closer handler now lets the existing nested-run deletion
path remove the complete final grapheme and its delimiters. A focused unit
regression and the browser suite cover the case.

The generated checker now runs by default. Its navigation positions avoid
currently hidden atomic syntax, and its list-exit exception matches the
existing one-step list behavior. The two remaining failures in the
always-hidden comparison are from that legacy interaction, not the reveal
variant. The property result covers the six fixtures and eight actions per
seed; it does not prove all possible editing sequences safe. Native manual
candidate-based IME checks remain open. On 2026-10-31 the owner opened and saved a disposable BOM file in the native app:
the heading rendered and the saved bytes still began `EF BB BF`. A link label
split by a soft line break remained one GFM link; a focused unit test now covers
that source form.

A separate local macOS bundle opened a disposable document containing mixed
emphasis, a link, quote, Unicode, tasks and fenced code. Visual/Markdown
switching preserved the original source, and Undo restored it after an edit.
An initial accessibility-driven copy/paste attempt selected a different
fragment than requested and was discarded as invalid evidence. A subsequent
mouse double-click selected exactly `bold`; ⌘C/⌘V inserted `**bold**` at the
target in the native app, confirmed in Markdown mode. An automated drag extended
the selection across the page without changing the source, so its result was
inconclusive. The owner then moved `*italic*` with the mouse to the paste target
in the native build and confirmed that its Markdown formatting and the original
sentence remained intact. IME candidate selection remains untested because no
Japanese or Chinese candidate-based input source is installed on this Mac;
Unicode display and paste do not substitute for that check.

The subsequent native boundary pass used the same disposable app and document:
Backspace joined `> *re*` with `> **mi**` as `> *re***mi**`, with the next quoted
line intact. Undo restored the two lines; Redo restored the join. Two Backspace
presses at the start of the paragraph below a fenced code block left its closing
backticks intact. Clicking into bold and moving by arrow revealed only the
active run without an extended selection. The real app screenshots of the clean
sample are [Visual](screenshots/m3-visual-reveal-2026-10-31.jpg) and
[Markdown](screenshots/m3-visual-reveal-source-2026-10-31.jpg); both are local
`review/claude-editor-proposal` builds from `359553a` with uncommitted changes
on macOS 26.7.1, captured 2026-10-31. No release artifact was tested.

## Initial prototype measurements (before integrity work)

Baseline is `359553a` with the original projection. Both models were measured
in the same local Node 24.19.0 / Vitest 5.0.5 process, with a fully parsed
representative prose/list/emphasis/link document. Each latency is the median
of five state-only edits, in milliseconds. This is not a macOS WebView frame
measurement; the upper observation varied with process and garbage collection.

| Source size | Endings | Current | Reveal prototype |
| --- | --- | ---: | ---: |
| 100 KiB | LF | 7.70 | 5.16 |
| 100 KiB | CRLF | 4.41 | 4.90 |
| 500 KiB | LF | 29.84 | 31.91 |
| 500 KiB | CRLF | 32.85 | 33.38 |
| 1.9 MiB | LF | 131.27 | 139.76 |
| 1.9 MiB | CRLF | 135.83 | 130.73 |

The reveal field reuses the complete base projection for selection-only changes.
Document edits still rebuild whole-document decorations. This prototype therefore
does **not** meet the requested viewport/incremental edit requirement. On a 1.9
MiB LF document, 40 isolated edits retain 40 full raw-source strings in undo
history in both models. The raw-source/undo implementation was deliberately not
changed; optimizing it must preserve BOM and mixed line endings separately.

| Check | Current | Reveal prototype |
| --- | ---: | ---: |
| Original frontend suite plus reveal tests | 218/218 | 215/222 pass; 7 old expectations fail, 4 new reveal tests pass |
| Existing Chromium smoke suite | Not rerun in this spike | 42/66 pass; 24 old expectations fail |
| Native macOS disposable-file smoke | Not rerun in this spike | Pass: WebView, Unicode edit, modes, Undo, save/reopen, unsaved-choice bridge |
| Explicit reviewer acceptance assertions | 0/17 | 0/17 |
| Seeded sequences with a safety failure | 186/2,000 | 245/2,000 |
| `input.ts` lines | 631 | 633 |
| Editor modules, excluding tests | 1,818 | 1,864 |
| Full raw snapshots after 40 isolated LF edits | 40 | 40 |

The reviewer supplied nine *recording* tests that all ran on main, but none had
assertions. The copy adds 17 exact acceptance assertions, all red on both models:
five hidden inline deletion/replacement cases; four heading/list/quote caret
cases; five bold-command cases (including the two already-bold runs); unchanged
URL encoding; busy checkbox; and BOM heading presentation. Other recorded cases
remain exploratory because their desired behavior is either unspecified or the
open Visual typing policy below. For example, both models hide `*` in `2*3*4`
and turn `Results` followed by `---` into Setext syntax.

### Scratch probe follow-up (2026-11-05)

The root scratch `visual-review.test.ts` was a result recorder, not an
acceptance suite. Eight additional assertions now cover exact source when
typing Markdown-like characters, Backspace at heading text, italic inside
bold, repeated Backspace beside bold, and a quoted join with an escaped star.
The focused review file passes 25/25 tests. [PR #37](https://github.com/olelbis/foldmark/pull/37) merged them after CI passed 308 frontend tests, 79 browser smoke tests and the macOS shell checks. Existing projection tests already
cover Setext headings, and the review file already covers the encoded link,
busy checkbox, BOM, hidden-delimiter edits, block-marker navigation and bold
toggles. Its findings are retained here; the raw recorder is not part of the
tracked suite.

The other recordings are not silently treated as passing behavior:

- Typing `2*3*4` preserves those exact bytes, while the GFM parser interprets
  `*3*` as emphasis. Escaped punctuation such as `\\*literal\\*` needs the
  pending Visual/GFM syntax-completeness decision.
- A direct call to CodeMirror's `deleteCharBackward` bypasses Foldmark's
  installed key handler; the user-facing Backspace path has an assertion.
- Heading on a list or quote currently yields `## - item` or `## > quoted`;
  removing a Setext heading leaves its underline; a multi-line selection with
  the Bullet command changes only the active line. These need a separate
  block-command UX decision and native review before asserting an outcome.
- Enter inside a formatted heading, quote or list can leave a style spanning
  source lines. The recorder alone cannot establish whether the Visual result
  matches the intended paragraph/list behavior. Keep these in the M3 mixed
  block/style review with native examples and Undo/Redo checks.

The seeded test uses seed `0x51a7cafe`, 2,000 eight-action sequences per model,
six disposable fixtures (including BOM/CRLF), and the same PRNG sequence for
both. It moves the generated caret out of currently hidden atomic spans before
an action. It checks that a transaction does not change part of a previously
hidden span, that ordinary single-caret deletion changes one visible grapheme
or merges lines (with existing link/checkbox/fence exceptions), raw-source
normalization after each action, and exact-byte Undo back to the starting
source. The shortest observed failure is one action in both models: from
`> *re*\n> **mi**\n> da`, press Delete at source offset 2 (seed `1369951101`);
the visible deletion invariant fails. This is a generated diagnostic, not yet a
native reproduction: the nearest valid UI caret position and exact desired
deletion must be confirmed before making it an application regression test.
The property checker is intentionally strict and its totals should not be
interpreted as a product defect rate.

## Existing tests that changed result

At the initial prototype stage, no existing test was edited. These seven
failures were **intended expectation changes** for a reveal model, not evidence
that their source or Undo assertions failed:

| Existing test | Previous expectation | Prototype result |
| --- | --- | --- |
| `visual.test`: hidden active construct | Active delimiters remain hidden and projection object is unchanged | Active delimiters are shown; projection changes on caret movement |
| `visual.test`: selection move keeps decorations | Selection reuses the same projection object | Base is reused, displayed subset changes |
| `workspace.test`: insert/edit link | Link source never appears in Visual | Active link shows brackets and URL |
| `workspace.test`: format/switch/Undo | Newly formatted active word shows no `**` | Active word shows `**` |
| `workspace.test`: boundary whitespace | Active combined run shows no `***` | Active run shows `***` |
| `workspace.test`: Enter before emphasis | Asterisks stay hidden near the caret | Asterisks appear at the active edge |
| `workspace.test`: combined bold/italic | Neither delimiter appears inside styled DOM | Active nested delimiters appear |

An eighth failure occurred initially in `enterBeforeBlockText`: it consulted the
temporarily filtered hidden ranges and missed an opening inline marker. The
prototype now consults the unfiltered syntax map for editing semantics. That
regression is fixed locally; the existing test passes again. The seven obsolete
display assertions have since been replaced with new reveal expectations while
retaining their link, formatting, selection, and Undo checks.

The integrity follow-up introduces one more expected contract change: an old
`desktop.test` expects a complete editor replacement to discard the input
file's UTF-8 BOM. The new editor document hides that BOM and the raw-source
serializer retains it, as the review prompt requires. That assertion now expects
BOM retention; a separate source test checks normalized offsets and exact bytes.

At the initial prototype stage, the 24 Chromium failures all stopped at their
first Visual display or DOM-caret assertion: one combined-format display; six quote/adjacent-style displays;
one quote/link-control display; two link-edge displays; one formatted drag
display; twelve emphasis Space/Enter edge displays; and one whole-format
cut/paste display. These were **intended visible-model expectation changes** at
the reported assertion, but their *later source and Undo assertions were not
reached* at that stage. The tests now assert active syntax reveal while keeping
those later checks; all 69 production Chromium smoke tests pass. The native
smoke passed with disposable files; candidate-based IME testing remains open.

## Input handler decisions

No special-case input handler can safely be removed on this evidence:

| Handler | Decision | Reason |
| --- | --- | --- |
| `backspaceBeforeInlineFormat`, `boundaryInput` | Keep for now; require equivalent tests before replacement | Revealing a marker does not make deletion, whitespace or partial selection safe. Early reviewer probes exposed paired-syntax failures that the integrity pass addressed. |
| `backspaceJoinQuotedLine`, `leadingInlineRun`, `trailingInlineRun`, `enterWithinQuotedItalic` | Keep; candidate for parser-based replacement | Mixed styles at quote boundaries remain independent of marker visibility. Regex reconstruction is fragile but removal would regress accepted native cases. |
| List/task and fence boundary handlers | Keep | They implement accepted block behavior and protected code separators. |
| Clipboard, paste confirmation and drag handlers | Keep | Revealed punctuation does not replace the Markdown clipboard contract or code-paste guard. |

The reveal implementation itself uses the parse tree to find active inline
constructs. It does not reparse Markdown with regex. Selection moves filter a
cached decoration set; edits still rebuild that set. The source and raw history
paths are unchanged.

## User-visible trade-offs and open decision

The active word can visibly grow by `*`, `**`, backticks, or a complete link URL
while the caret enters it, then contract when the caret leaves. A link URL may
be long and change line wrapping. The integrity follow-up protects the tested
delimiter and whitespace edges, including adjacent bold and italic runs.
The focused native clipboard and drag checks passed, but untried combinations,
external-app clipboard transfer and candidate-based IME sequences could still
produce invalid Markdown.

**Open product decision:** Should typing `*`, `_`, or `---` in Visual mode be
literal by default? Auto-escaping makes arithmetic and identifiers predictable
but requires explicit controls/shortcuts for intentional Markdown syntax and
careful handling of pasted source. Keeping Markdown shortcuts preserves fast
authoring for experienced writers but can unexpectedly hide typed characters.
This spike does not select either policy.

## Remaining native compatibility checks

Use disposable documents and test: mouse clicks at both edges of bold/italic,
inline code and links; IME composition and candidate selection; drag/drop of
mixed formatting; copy/paste with Outlook and Teams; Undo/Redo across Visual and
Markdown switches; keyboard navigation around hidden heading/list/quote/task
markers; nearby code fences; and 500 KiB documents in the actual WebView.
Inspect raw Markdown after each source-changing action. The focused native
checks above are complete; external-app transfer and candidate-based IME are
**not yet completed**. The owner preferred the reveal interaction and confirmed
one formatted drag; that does not claim the full compatibility checklist passed.

## Documentation after merge

The historical M1 evidence records the earlier always-hidden model; it now
points to this later M3 change. README, roadmap, changelog, architecture,
syntax matrix, site preview and ADR-015 describe the merged development
behavior and its limits. The two real native screenshots are paired to one
disposable document captured before the merge. Neither they nor the green PR
checks imply that a downloadable alpha has been published.
