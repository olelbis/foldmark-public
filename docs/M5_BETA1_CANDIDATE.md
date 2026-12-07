# Local beta.1 / build 24 candidate

**Historical build evidence:** the [6 December GPL migration](../LICENSING.md) changes new source/packages only. Proprietary/NDA statements below describe their exact old artifacts; they are not current GPL conditions. No package/result or screenshot build identity is relabeled.

**4 December 2026 — clean local candidate prepared and verified; integrated in [PR #106](https://github.com/olelbis/foldmark/pull/106) as `cfc9999` on 5 December 2026.** The owner selected `v0.1.0-beta.1`, build `24`, from integrated main `90b31eb`, following the [beta-entry assessment](M5_BETA_ENTRY.md). Source freeze: `82df51771fa88e753f2f8d8ee805df01473739ea` on `release/private-beta1-candidate`. Necessary commits, package checks, push and one PR with duckbreast review are owner-authorized; CI and merge remain owner-controlled. No delivery or publication.

## Exact artifact

| Field | Verified local identity |
| --- | --- |
| Product / build / architecture | `v0.1.0-beta.1` / `24` / arm64 |
| Application and packaging source | `82df51771fa88e753f2f8d8ee805df01473739ea`, clean, `dirty=false` |
| ZIP | `Foldmark-0.1.0-beta.1-build24-arm64.zip` |
| ZIP bytes | 12,084,266 |
| ZIP SHA-256 | `bb8b747d779f83d73f723e81b6dec9014e1916bab990ec02aaf4c54e7d4ac1e3` |
| Executable SHA-256 | `cc4d3081f7956edb38b9cf26fc9a6544dd3eb54ed290d47ae8fe672292ea8f2a` |
| Distribution | Schema 2; `signing=adhoc-evaluation`, `purpose=evaluation`; 20 payload hashes, 36 notice groups |

Later documentation commits do not rebuild or relabel this artifact. Archive reproducibility below concerns repeated packaging of identical reviewed inputs, not bit-identical recompilation or signing.

## Selected scope and preservation

The candidate retains alpha.23's integrated runtime behavior and supported syntax/platform contract. Go/frontend/plist version/build metadata change to beta.1/build24; Wails' descriptive bundle comment becomes channel-neutral, **Foldmark Markdown editor**. Numeric macOS product version remains 0.1.0. No new editor feature, dependency, document/recovery schema, licence or support expansion. Apple Silicon/macOS 26.7.3 remains the reference baseline.

Production frontend and Go builds used clean source `82df517`, separate staging and the normal bundle layout. The build did not invoke `make desktop-private` or write its owner-app destination. Go 1.27.4, pnpm 11.25.0, child Node 24.19.0, Python 3.14.6 packager and bundled PDF runtime; host Apple Silicon/macOS 26.7.3(25G342). Native tags: desktop/wv2runtime.download/production, `-trimpath`, existing macOS 26.7.1/UniformTypeIdentifiers CGo flags, actual clean revision embedded.

The associated alpha.23 executable remains SHA-256 `3d56c3a2fa3449a289a8b2f51f829e7cf71aa7ad0806756cb8325d1e2bd498f4`. The original clean alpha.23 ZIP remains `4427f96e31f0f215657bc6e4c9c7d2e83f954ccd4e202febecabb91908be6ea1`. Both preservation hashes match before and after preparation. Alpha.23 was not replaced, launched or used for smoke. No document, real profile, setting, draft, private backup or `.md` association was changed; no user-state copy is an archive input.

## Validation and materials

- Immediate branch-opening `pnpm --dir frontend audit:dependencies` on 3 December: no known vulnerabilities or exceptions. pnpm 11.25.0; Node 24.22.3 launcher warning versus pin 24.19.0 retained. No new branch/audit cycle was created for the authorized source freeze.
- Existing native-tag `TestVersionMetadata` passes with the established CGo flags, including a final check before freezing source. Go/frontend/plist agree on beta.1/build24. Existing synthetic `test_beta_adhoc_explicit_policy_and_legacy_boundary` passes; this remains policy/refusal evidence, separate from the real archive checks below.
- Private frontend strict TypeScript/Vite build passes with child Node 24.19.0 confirmed by `pnpm exec node --version`; clean production native build passes. Initial restricted PATH omitted pnpm and failed before building, then was corrected. Existing launcher engine, >500kB bundle and duplicate-lobjc linker warnings remain. No new application coverage or full suite claimed.
- All 12 actual executable Go modules match the reviewed alpha.23 graph; frontend/module locks unchanged. Reconstructed inventory and full notices match alpha.23 byte-for-byte (36 groups). Application and Wails-tool `go mod verify` pass. No new complete build-tool/legal audit is inferred.
- Canonical source/evaluation/brand terms match selected source and copies inside/outside the signed app. Sample, inventory, README/report, mandatory update/recovery guide, manifest and external checksum included. Reference NDA PDF/editable text identify beta.1/build24, exact source and ZIP name, dated 4 December 2026. All three pages rendered/visually checked; clauses unchanged, parties/signatures blank. Renderer printed a Fontconfig configuration warning but produced all reviewed pages without visible defects. No agreement acceptance inferred.
- Non-REVIEW record/create/verify pass with explicit `--signing-policy adhoc-evaluation --package-purpose evaluation`. Two build records, two ZIPs and external checksum files are byte-identical. Checkout remained clean throughout build, recording, both package runs and artifact checks.
- Independent `ditto` extraction verifies all 20 payload hashes, actual beta24/product0.1.0 plist, arm64, executable 0755, clean-source/executable identity, trimpath/no local-user paths/source maps and strict ad-hoc signature. The descriptive plist comment matches the new channel-neutral metadata.
- Exact extracted native `-smoke` passes with temporary Go/Foundation/WebKit homes and a sandbox denying reads/writes under the real user home. A compiled Foundation `NSHomeDirectory()` probe confirms the temporary home. Smoke reports native webview mounting, Unicode edits, mode switching/history, disposable save/reopen, templates/snippets and unsaved-choice bridge checks. It uses no production single-instance lock or user files. No native chooser/full menu/owner trial is inferred from this smoke.
- `govulncheck -mode=binary` on that exact extracted executable reports **No vulnerabilities found**. Previous alpha.22 Go and alpha.23 frontend/browser/native coverage/source checks retain their actual identities; they are not relabeled beta test runs. No new benchmark, source scan, general regression campaign or UI screenshot session.

The standalone ZIP and external checksum are the package outputs. Local BUILD-RECORD, copied MANIFEST, verification summary and raw build/material/render/smoke/scan/repeatability evidence are retained separately; they are not attachments, source commits or private download links.

## Acceptance boundaries

This is a local private evaluation candidate, not an accepted or published beta release. Co-creator syntax-reveal review, actual downloaded second-Mac acceptance and real-writing feedback remain open under [the assessment](M5_BETA_ENTRY.md). The owner's separately accepted dirty alpha.23 does not certify this beta artifact. Issue #12 remains unchanged in this task and retains its alpha.23 identity; no tester message or handoff was made.

Stable signing/normal installation, stable-use terms, final artifact acceptance and final formal performance gates remain open. No Developer ID, notarization, Apple submission, stable-use grant, payment, tag or publication. Reference NDA and checksums are not delivery approval.

No new upgrade/downgrade pair is certified. Original 16↔17 evidence remains bounded; older builds may reject large expanded JSON drafts despite unchanged schema 1. Recover/save with the producing version and follow [the existing guide](private-package/UPDATE-RECOVERY.txt); do not infer safe arbitrary downgrade.

Actions remains disabled through 7 December 2026 inclusive without automatic resumption afterward. SECURITY.md, dependency inventory, limits, site source, badges and native capture labels retain their existing policy and measurement scope. No owner app replacement, website deployment, external delivery or source/release/package publication.
