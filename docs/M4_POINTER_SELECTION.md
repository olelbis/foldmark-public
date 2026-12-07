# File/Export pointer activation and Visual code selection

**Alpha.23/build 23 — merged in [PR #104](https://github.com/olelbis/foldmark/pull/104) as `044c681`, 3 December 2026 (Europe/Rome).** The owner reported both defects in `v0.1.0-alpha.22 (build 22; cd6bf397f0d3-dirty)`. No real document/profile or running owner app was used for the tests.

## Reproduction and correction

### File and Export clicks

WebKit does not keep a menu button focused during mouse down. The focus-out handler hid the panel before the subsequent click could reach its action. Keyboard activation worked; Chromium's different button-focus behavior masked the bug in prior browser checks.

Before the fix, actual pointer tests passed in Chromium but failed for both File → Save As and Export → HTML in WebKit. A separate native review copy also closed File → Save As without opening a chooser. That baseline copy is alpha.21 with the same menu/selection runtime as alpha.22; automated baseline checks used the current main production assets. The owner's running alpha.22 was left alone.

The header now prevents the default primary mouse-down blur **only for enabled buttons in its active panel**. Click routing remains in the existing Workspace delegate. Outside focus/click, Escape, Tab, disabled states and keyboard commands retain their existing handling; the new listener is removed on destroy. There is no timer, duplicate command dispatch or file-service change.

### Visual code selection

CodeMirror draws selection below the content. Both the selection and opaque code backgrounds used `--soft`, hiding the selected range. A distinct theme-specific selection color and translucent code backgrounds let that highlight show through, including inline code. Text color and source/selection/history behavior are unchanged.

The focused browser regression compares actual painted line screenshots before/after selection. Before the fix only 30–32 pixels changed in each theme/engine; after it, every case passes the >500 changed-pixel check. This detects a hidden selection layer rather than checking only CSS declarations. Replacement and Undo restore the original code and clean state. This is a scoped visibility correction, not the deferred formal contrast/VoiceOver review.

## Local checks

- Clean/aligned main `1fe0d384d853f21499db71d27563314d79b8cf0b`; branch `fix/header-menu-pointer-code-selection`. Immediate `pnpm --dir frontend audit:dependencies`: no known vulnerabilities or exceptions; Node24.22.3 versus pinned24.19.0 engine warning, pnpm11.25.0.
- `pnpm --dir frontend coverage`: **564 passing, one existing diagnostic skipped**. Lines97.91% (3054/3119), statements94.23%, branches88.48%, functions94.58%; existing thresholds/exclusions unchanged. One new unit case reproduces the mouse-down/blur/click order.
- **12/12 production browser cases pass**, six each in Chromium and WebKit: pointer File/Export activation, light/dark painted code selection plus replacement/Undo, and existing About focus/reduced-motion cases. Native bridge responses are disposable mocks in browser tests; actual Cocoa choosers are checked below.
- `pnpm --dir frontend build`: strict typecheck/production build pass. Initial test code used the wrong Export label; it was corrected to the actual `HTML…` before baseline confirmation. Strict unchecked-array errors in the pixel-test helper were corrected before the final build. Neither test error is claimed as another application defect.
- Native-tag `TestVersionMetadata` passes with the existing macOS26.7.1/UniformTypeIdentifiers flags. Go/frontend/plist agree on alpha.23/build23. No Go runtime or dependency change; prior alpha.22 Go coverage/scans retain their actual labels. Existing engine/bundle-size/duplicate-library warnings remain.

## Native review and capture identity

Actual macOS26.7.3 (25G342), Apple Silicon, alpha.23/build23, `1fe0d38-menu-selection-isolated-dirty`. Review executable SHA-256 `a39e37e95c6d84db27acc5226dd38c175e626ffd8380674577909381d7f6f4a8`.

A temporary Go overlay changes only the single-instance namespace; copied bundle ID remains `io.github.olelbis.foldmark.table-feedback-review`. Temporary HOME/Foundation/WebKit/TMPDIR and a sandbox deny the real user home. These are review copies under `/private/tmp/foldmark-menu-code-review` and `/private/tmp/foldmark-menu-code-fixed`, not delivered builds. Both exited; their temporary registrations were removed. The user's normal Foldmark process stayed running and was never selected or modified.

- Mouse File → Open loaded only the disposable code fixture.
- Native selection of a code line is visibly highlighted. Paste replaces it; Undo restores it and clean state; Redo/Undo remain usable.
- Mouse File → Save As opens the chooser and writes `verified-native.md`. Its 126 bytes equal the original exactly: BOM and eight CRLF retained, SHA-256 `9d55d46aa984e0158aa6dd9ffb38e4e29e10054dc283fa3c7fc3f17f598b99ff`.
- Mouse Export → HTML opens the chooser and writes only the local test HTML, with original code and exact alpha.23/build provenance. Mouse Export → PDF opens its chooser; Cancel retains the clean document. No new PDF-rendering acceptance is claimed.
- About shows the actual alpha.23/build23 isolated identity. No clean ZIP, real-use week or second-Mac result is inferred from these agent checks; the later owner confirmation is recorded below.

![Real native Visual code selection after the correction](screenshots/m4-code-selection-native-2026-12-02.jpg)

*2 December 2026, macOS26.7.3; alpha.23/build23 `1fe0d38-menu-selection-isolated-dirty`, disposable code. Native dark appearance; both appearances have browser checks.*

![Save As chooser opened by clicking the header menu action](screenshots/m4-menu-pointer-save-native-2026-12-02.jpg)

*Same build/session. Actual native chooser reached by mouse; only temporary data. [Native About capture](screenshots/m4-menu-code-about-native-2026-12-02.jpg).*

## Owner local app update — functional trial accepted

After the isolated checks, the owner explicitly requested updating the app associated with `.md` files while preserving documents/settings/drafts, then preparing the ZIP/materials only if the owner trial succeeds. The association query identified the normal development app, previously alpha.22/build22 `cd6bf397f0d3-dirty`, rather than the isolated review copy.

With Foldmark fully stopped, a separately staged **normal-namespace** alpha.23/build23 `1fe0d384d853-dirty` passed strict ad-hoc signature and isolated native smoke. Its executable SHA-256 is `3d56c3a2fa3449a289a8b2f51f829e7cf71aa7ad0806756cb8325d1e2bd498f4`. The previous app and whole targeted user-data directories/preferences were preserved in a private local backup outside the repository/package inputs. Profile bytes/permissions matched before and after the app-only replacement. No personal document was read or written, no app was force-quit, and no recovery choice was made for the owner.

macOS now resolves `.md` to the same normal app location with bundle ID `io.github.olelbis.foldmark`, build23. The replacement was not launched against the real profile by the agent. This is the owner's **dirty local trial**, not a clean record/create/verify ZIP. The owner confirmed both menu clicks and Visual code selection work in the normal app. Final packaging is therefore authorized in scope, and the owner authorized the necessary commits, packaging, evidence/issue updates, push and a single PR. record/create/verify will bind a clean source revision. No clean source provenance or generic downgrade compatibility is inferred.

## Clean package prepared after owner trial

The [clean alpha.23 ZIP](PRIVATE_PACKAGING.md#clean-alpha23-local-preparation) binds commit `a8a1d69` and its own executable/checksum. Record/create/verify, repeated output and extracted isolated smoke pass. The accepted owner app remains `1fe0d384d853-dirty`; no owner packaged-app/second-Mac or downgrade acceptance is inferred.

## Scope and policy

README/roadmap/changelog, menu/code/version/release/compatibility/site guides reflect the branch. SECURITY.md, dependencies and known limits were reviewed: no policy, permissions, source/draft format, license, platform or dependency change. The site's primary historical alpha.17 capture stays correctly labeled; no site source claim or deployment needs changing. Earlier app/package evidence keeps its identity. Alpha.20/21 ZIPs and owner data remain unchanged; the [clean alpha.23 package](PRIVATE_PACKAGING.md#clean-alpha23-local-preparation) is now prepared separately.

Actions remains disabled; CI not run. No workflow, issue message, delivery/publication or Apple submission. The owner authorized necessary commits, push and a single PR with duckbreast review; CI/merge remain owner-controlled.
