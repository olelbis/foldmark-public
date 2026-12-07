# M5 — Beta entry assessment

**6 December 2026 licensing update:** new GPL code/packages use [corresponding-source requirements](GPL_DISTRIBUTION.md), not proprietary evaluation/NDA/stable agreements. The historical beta-entry analysis and external acceptance below retain their exact scope; [the migration](GPL_MIGRATION.md) introduces no release approval.

**Follow-up, 4 December 2026:** the owner-selected [local beta.1/build24 candidate](M5_BETA1_CANDIDATE.md) is prepared from clean `82df517`, with reproducible ZIP and isolated extracted smoke. Integrated in [PR #106](https://github.com/olelbis/foldmark/pull/106) on 5 December 2026; this does not close the external acceptance gaps below or authorize delivery.

**3 December 2026 — assessment integrated in [PR #105](https://github.com/olelbis/foldmark/pull/105) as `295d314`, not a beta declaration.** Baseline: clean main `0a913ee8f4cb3f38a2b9d3d00169f1a122aab1b9`, including PR #104. This assessment applies the existing [roadmap](../ROADMAP.md), [release policy](RELEASES.md) and [supported scope](MARKDOWN_SUPPORT.md#m3-syntax-scope-toward-beta). It introduces no new feature requirement or release-gate waiver.

## Decision

**The recorded engineering evidence supports proposing an internal beta candidate. It does not yet support declaring a completed beta release or authorizing its delivery.** No outstanding reproducible supported-workflow defect requiring another implementation change is identified in the reviewed records. This is an evidence review, not proof that the application has no defects.

The remaining product acceptance gaps are the co-creator's syntax-reveal review and the actual downloaded-package second-Mac result. They do not prevent independent local preparation. Before any restricted handoff, the existing recipient/agreement/delivery prerequisites also apply. Selecting and verifying an actual beta artifact remains necessary; the existing alpha.23 ZIP cannot be relabeled as beta.

M4 owns the beta usability/compatibility work; M5 supplies this readiness decision toward stable. M5 completion, a week of real writing, signed stable installation and formal performance sign-off are not prerequisites for starting local beta preparation. No beta source version or artifact is selected by this document.

## Existing evidence supporting preparation

| Area | Evidence reused, with its actual scope | Assessment |
| --- | --- | --- |
| Core writing and supported syntax | [Bounded M3 reconciliation](MARKDOWN_SUPPORT.md#m3-syntax-scope-toward-beta), merged PR #92: supported editing/source-only routes, output limits and 148 selected existing tests at its recorded baseline. Individual feature records retain native/owner acceptance. | No missing promised syntax implementation identified. Full GFM conformance and arbitrary construct combinations are not claimed. |
| Save, conflict and recovery | [PR #103 / alpha.22](M2_LIFECYCLE_SAFETY.md): directory-alias conflict/copy bypass and expanded-JSON draft rejection reproduced and corrected; Go race/production checks, vet, integrity and scans pass at their recorded revision. Critical Go statements 90.50%; overall 84.91%. | Corrected defects are integrated. Remaining filesystem race and bounded crash-draft behavior are documented limits, not newly reproduced blockers from this review. |
| Current UI defects | [PR #104 / alpha.23](M4_POINTER_SELECTION.md): 564 frontend tests pass, one existing diagnostic skipped; 97.91% lines; 12 scoped Chromium/WebKit cases and isolated native mouse/code-paste/history checks pass. Owner confirmed both fixes in normal dirty alpha.23. | File/Export mouse activation and invisible code selection are resolved within the recorded scope. Owner feedback does not certify the clean package. |
| Keyboard and input | [Keyboard review](M4_KEYBOARD.md), native Find acceptance and owner Japanese Romaji composition recorded in the [roadmap](../ROADMAP.md). | Core scoped keyboard/IME evidence exists. No new universal dialog or accessibility claim. |
| Long content and interoperability | [Mixed native alpha.21 session](M4_MIXED_DOCUMENT.md): 1,000 sections, 16 images, 16 tables, two edits with history/mode switch/save/reopen and exact intended BOM/CRLF bytes/assets. [Formatted copy](M3_FORMATTED_COPY.md): owner checked Outlook and Teams; SharePoint excluded. | Representative correctness evidence exists. No formal speed, memory or maximum-size acceptance is inferred. |
| Exact local package | [Clean alpha.23](PRIVATE_PACKAGING.md#clean-alpha23-local-preparation), source `a8a1d6963a0a362d98d9b07d2d1e5152727b623c`: record/create/verify, repeatable output, extraction/hash/signature checks, isolated native smoke and exact-binary scan; updated legal references and 36 notice groups. | A real reproducible alpha package exists; no beta artifact, second-Mac acceptance or general downgrade guarantee. |
| Producer capability | [PR #98 / alpha.20 producer](M5_BETA_STABLE_PACKAGING.md) explicitly supports beta evaluation with ad-hoc signing or a separately accepted Developer ID path. | Beta evaluation does not require purchasing/signing merely to use the available ad-hoc policy. Existing private terms and opening limitations remain. No actual Developer ID candidate is certified. |

Later documentation commits do not change these measurements. Runtime sources, metadata and packaging scripts at assessment baseline are identical to the clean alpha.23 package source; that comparison does not convert the separate evidence into a new final-candidate test run.

## Actual open decisions and acceptance gaps

| Item | What it blocks | Minimum evidence or decision needed |
| --- | --- | --- |
| Co-creator syntax-reveal review | Closing the existing M3 review / first-release acceptance item; not independent local preparation. | Duckbreast reviews markers near the caret against the agreed supported behavior. Record the outcome and triage an exact reproduction if a defect is reported. PR #29 is merged but has no submitted review, discussion comment or inline review comment as checked on 3 December. Merge is not that acceptance. Owner Romaji acceptance is already complete and need not be repeated. |
| Downloaded second-Mac check | Closing the existing package-opening/installation acceptance item; not local engineering work. | [Issue #12](https://github.com/olelbis/foldmark/issues/12) still has three historical owner comments and no duckbreast response. Obtain the actual authorized artifact/OS/open/edit/save/reopen/conflict/recovery report. A locally rebuilt app is not a substitute. Retain the report's exact alpha or beta identity; a report on one package does not certify changed bytes. |
| Package/source handoff prerequisites | Project-maintainer release/delivery of a selected artifact. | New GPL builds need complete matching corresponding source/notices and owner delivery instruction; no NDA/expiry restriction on recipient GPL rights. Historical proprietary packages retain the source-bound agreements in their records. See [current licensing](../LICENSING.md). |
| Owner candidate selection and exact artifact | Calling a build beta or accepting a beta package. | Explicit owner decision on supported scope and beta version/build; align all metadata with an increasing build counter. Build from selected clean source, use the existing evaluation producer, update actual material identities, and perform pertinent exact-artifact checks. Reuse unchanged feature evidence; rerun affected checks only for changed behavior or an unresolved finding. Commit/push/PR and later packaging remain separately authorized actions. |

These are acceptance or authorization gaps, not four presumed software defects. The open GitHub issue list contains only #12 at this snapshot; absence of filed bugs is not a completeness guarantee. No new issue or tester message was sent during the evidence review; the documentation PR requests duckbreast review under the owner-authorized workflow.

## Requirements that do not block local beta preparation

- **Stable use and installation:** complete corresponding-source delivery, Developer ID/notarization, the actual signed candidate, clean-machine normal opening, and signer/state transition acceptance remain required by [the stable installation definition](M5_PRIVATE_INSTALLATION.md). They are not silently waived, and no expenditure or Apple submission is authorized.
- **Real writing and performance:** continue actual writing and triage reproducible failures. The recorded normal week of feedback is required before recommending stable, not before starting beta preparation. Formal benchmarking stays last on the selected stable candidate; a session's wall-clock duration supplies no latency metric.
- **Deferred or unsupported scope:** VoiceOver, formal contrast, enlarged text, the optional drag switch, SharePoint, older macOS, Intel/other platforms, structural Visual table editing and optional public-update/Store/Homebrew paths are not added as beta entry requirements. Keep the existing Markdown route for table structure and the documented syntax/output limits.
- **CI availability:** Actions remains disabled through 7 December 2026 inclusive with no automatic resumption afterward. Pertinent local results are retained; CI is not run or described as passing. This assessment does not require a paid run or a new general regression campaign.

The platform remains **Apple Silicon/macOS 26.7.3**. Older technical deployment targets or historical runner results are not wider installation acceptance. Existing 16↔17 update/rollback evidence remains bounded; older apps can reject large expanded JSON drafts despite schema 1. Recover/save with the producing version and follow [the existing guide](private-package/UPDATE-RECOVERY.txt); do not infer a safe arbitrary downgrade.

## Recommendation at assessment time

Ask the owner whether to select a **local private beta.1 candidate** from the integrated scope, retaining the ad-hoc evaluation route unless a different route is explicitly authorized. This is the next productive action if the owner accepts the supported scope; no additional alpha or speculative fix is justified solely by the pending external reports. Continue to show those reports as open rather than declaring the first-release gates passed.

This recommendation does not start the version change, build, replacement of the owner's app, signing, packaging, delivery, tag or publication. Any later candidate must retain its own clean identity and applicable validation. If a concrete supported-workflow blocker arrives first, prioritize its focused correction over the candidate label.

## Assessment validation

- Branch `docs/m5-beta-entry-assessment` from clean/aligned main `0a913ee`; all five worktrees inspected and preserved. Immediately after branch creation, `pnpm --dir frontend audit:dependencies` passed on 3 December 2026: no known vulnerabilities, no exceptions. pnpm 11.25.0; Node 24.22.3 differs from pin 24.19.0 (retained engine warning). This is a new dependency audit, not a new binary scan.
- Reused the records linked above. No new application test suite, benchmark, coverage measurement, build, native session, artifact verification or owner acceptance is claimed. No user app, personal document, setting or real draft was opened or modified.
- Reviewed SECURITY.md, dependency inventory, known limitations, README badges, native screenshot identities and local site source. No policy, graph, visual behavior or support claim changes; current alpha.23 version/build and earlier evidence labels remain. Documentation links and diff consistency are checked locally; no site deployment or workflow operation.
- On 3 December 2026 the owner authorized commit, push and one documentation PR with duckbreast review. This does not select or prepare a beta candidate. CI and merge remain owner-controlled; no delivery or publication.
