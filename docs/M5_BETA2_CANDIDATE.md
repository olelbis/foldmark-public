# Local GPL beta.2/build25 candidate

**7 December 2026 — local preparation and owner-authorized app replacement.** Built and packaged from clean main `f6d1be529c6742064b8f3ddeb9f3d36b50fa162f`, after PR #107. No new runtime change, version bump, delivery, public source/binary release or site deployment. This documentation follows packaging and does not change the recorded source or archive bytes. CI is not run; Actions remains disabled without automatic resumption.

## Exact identity

| Field | Verified local value |
| --- | --- |
| Product / build / architecture | v0.1.0-beta.2 / 25 / arm64 |
| App and packaging source | `f6d1be529c6742064b8f3ddeb9f3d36b50fa162f`, clean; packaging dirty=false |
| ZIP | `Foldmark-0.1.0-beta.2-build25-arm64.zip` |
| ZIP bytes / SHA-256 | 99,149,693 / `b5178a53c4218a7e311223929ed90d62dd0218ab8bcb9db1ab84323db6b05783` |
| Executable SHA-256 | `576e4752891362518a12d1bbe694b228a2657140ef384b4a19fc2d2f1b678624` |
| SOURCE-CODE.zip bytes / SHA-256 | 91,554,250 / `5d6081969032303d89820f46ede08c6f18609f328311906fb2c7f1471d896c91` |
| Policy | Schema 3; GPL-3.0-only; signing=adhoc-evaluation; purpose=evaluation |
| Inventory | 20 hashed payload files, 36 notice/source groups |

Local output: `output/foldmark-gpl-beta2/` under the owner's separate preparation workspace. The package and external checksum are under `package/`; reviewed source input/receipt under `materials/`; BUILD-RECORD.json, VERIFICA-PACCHETTO.json, AGGIORNAMENTO-APP.json and operational evidence are retained locally. No archive, backup or real-profile content is committed to this repository.

## GPL and preferred-source review

Canonical GPL text, separate brand terms, complete upstream notices, inventory, disposable sample and exact selected-source GPL instructions are present. The signed app has all four required legal texts. The upstream notice body and inventory match beta.1; only the Foldmark preamble changes to GPL. No NDA, expiry or bespoke software-use agreement is included. Historical archives, including beta.1, remain unchanged.

SOURCE-CODE.zip contains **18,540 regular files, 240,544,415 uncompressed bytes**: every tracked project file byte-identical to f6d1be5 and 36 distinct third-party groups. No .git history, ignored/untracked owner files, user profile, credentials, signing secrets or private documents. Paths, modes, case collisions and archive bounds pass the actual producer checks.

All twelve shipped Go modules include their complete verified module source and notices. Pkg/errors predates modules; its original proxy-generated module descriptor is included as SOURCE-MODULE.mod and materialized as go.mod only in reconstruction. Go runtime source is included from pinned Go 1.27.4; compiler binaries and Apple System Libraries are external general-purpose/System Library requirements.

The 22 shipped frontend packages include exact published JS/types **and preferred upstream TS/grammar/JS**, not only dist output. Each npm tarball's integrity matches the frozen lock and its files match the installed build input; upstream snapshot commit and package name/version are checked. Vite's emitted-helper group includes the complete upstream repository source. Its registry-provided SLSA subject/source commit matches the exact tarball and official tag; no independent Sigstore verification is claimed. Twelve Vite-only env/test-fixture or symlink entries are not materialized, with paths/hashes/targets retained in provenance; no required production helper source is omitted. Each group carries provenance and licence notices.

## Actual reconstruction and checks

Toolchain: Apple Silicon/macOS 26.7.3 reference, Go 1.27.4, pnpm 11.25.0, child Node 24.19.0; deployment flags 26.7.1 and UniformTypeIdentifiers, private production frontend, native desktop/wv2runtime.download/production tags, trimpath and actual f6d1be529c67 revision injection. The staging build never writes the installed app path. Existing Node launcher/pin, >500kB bundle and duplicate-lobjc warnings remain.

- Production build and app/packaging record come from clean main. Go build metadata confirms clean revision, trimpath, arm64 and the actual production graph. App/tool module integrity checks pass.
- A **fresh extraction of the final source ZIP** runs its included `third-party/23-frontend/rebuild-from-source.py` successfully. It builds Foldmark TypeScript using frozen general-purpose tooling and the included exact frontend JS/types, and compiles all twelve native modules through local source replacements with GOPROXY=off. The matching preferred upstream frontend sources and their own build scripts are included for modification; this check does **not** claim all upstream TS/grammar packages were regenerated, an independent legal/ownership attestation, a fully offline tooling install or bit-identical recompilation.
- The recipe was corrected during preparation for pnpm transitive links, explicit Go toolchain selection and the legacy module descriptor; the **final archived recipe** passed on a new extraction. No project implementation was changed for those preparation adjustments.
- Non-REVIEW record/create/verify pass; two records and two ZIPs are byte-identical. Independent ditto extraction verifies all 20 manifest hashes, source receipt, plist/build/revision, executable permissions and strict ad-hoc signature. No Developer ID/notarization or trust bypass.
- Extracted packaged app **and** reconstructed executable pass native smoke: mounted webview, Unicode edit, mode/history, save/reopen, disposable images and HTML/PDF paths, templates/snippets and unsaved-choice bridge. Separate HOME/CFFIXED_USER_HOME/TMPDIR and a sandbox deny reads/writes under the real owner home; a Foundation probe confirms the temporary home. No real-profile acceptance is inferred.
- Govulncheck on the exact extracted executable reports **No vulnerabilities found.** No binary upload. Existing app/feature coverage and screenshot build labels are reused with their original scope; no new general regression series, performance benchmark or second-Mac test is claimed.
- Documentation branch-opening audit, immediately after branch creation on 7 December: `pnpm --dir frontend audit:dependencies` passes without exceptions, **No known vulnerabilities found**; existing launcher Node 24.22.3 versus pin 24.19.0 warning retained. Packaging was completed on clean main before this documentation branch.

## Owner app replacement and preservation

The .md handler resolves to the same `build/bin/Foldmark.app`, bundle ID `io.github.olelbis.foldmark`. Foldmark was confirmed stopped. The previous accepted alpha.23 executable is retained unchanged as a private rollback backup (old SHA-256 `3d56c3a2fa3449a289a8b2f51f829e7cf71aa7ad0806756cb8325d1e2bd498f4`); both a verified copy and parked original are retained. The final extracted beta.2 app replaces only the bundle at that existing path. Read-back handler, executable bytes, plist and strict signature pass.

Whole existing Foldmark Application Support, WebKit, preferences and Saved Application State paths were backed up privately, with owner-only backup directory/manifests. File bytes, symlink targets, modes and ownership match before/after. The backup is deliberately excluded from project/package/source/evidence payloads. An initial conservative staging comparison stopped before replacement because /private/tmp and the install directory inherit different Unix groups; final installed app bytes/modes match, and real-profile byte/mode/ownership comparisons remain strict. No user documents were opened or modified and the new app was not launched against the real profile by the agent.

Source inspection from clean alpha.23 to f6d1be5 shows only SPDX changes in recovery store, document session, recent store, sidebar and file/recovery bridge; no format migration. This supports preservation but does not certify arbitrary downgrade pairs. [Update/recovery instructions](private-package/UPDATE-RECOVERY.txt) and [existing transition evidence](M5_PRIVATE_UPDATES.md) retain their actual alpha.16/17 scope; keep both current data and old app backups rather than restoring an old profile over newer work.

**Owner launch/About/normal-use confirmation: pending.** Requested check: v0.1.0-beta.2/build25/f6d1be529c67 without dirty, ordinary .md open, settings and expected work present. Keep the backup until accepted. Second-Mac downloaded-candidate acceptance, co-creator syntax review, real-use feedback and final stable performance remain open. This local installation is not an external delivery or stable declaration.

## Review boundary

Final documentation checks: 871 local Markdown targets/heading anchors in 124 Markdown files, git diff --check and the allowlisted local-site HTTP smoke pass. No site deployment.

SECURITY.md, known limits, dependency graph, local site copy, screenshots and measured badges reviewed: no support expansion, new security promise or visual-control change; no new screenshot/coverage relabeling required. The site source needs no new download or version assertion. The owner explicitly authorized commit, push and one documentation-only PR with duckbreast review on `docs/beta2-gpl-package-record` on 7 December 2026. CI and merge remain owner-controlled; this authorization does not confirm normal-use acceptance. No issue #12 update or tester message was requested in this task. No workflow, paid operation, Apple submission, publication, tag or release occurred; unrelated worktrees are preserved.
