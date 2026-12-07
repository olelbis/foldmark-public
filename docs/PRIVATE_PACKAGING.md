# Private evaluation packaging

**Current public-beta policy, 7 December 2026:** [beta.2/build25, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

**Public beta.2 preparation,7 December 2026:** [privacy/repository/Pages plan](PUBLIC_BETA_PUBLICATION.md), [recipient-local signing](PUBLIC_BETA_INSTALLATION.md) and [release draft](releases/beta2-release-draft.md). The owner selected local signing for beta users and GitHub-only contacts; no Developer ID purchase or Apple submission. Existing archives are unchanged; a fresh clean public-source identity/package and separate publication approval remain required. Stable signing/acceptance gates remain unchanged.

**GPL migration integrated in [PR #107](https://github.com/olelbis/foldmark/pull/107) on 7 December 2026 (`c5ff207`), beta.2/build25:** [current policy](../LICENSING.md) and [source/package requirements](GPL_DISTRIBUTION.md) supersede proprietary/NDA/stable-use restrictions for new builds. Historical artifact identities and results below remain unchanged. The latest local package is now [GPL beta.2/build25 from clean `f6d1be5`](M5_BETA2_CANDIDATE.md), with corresponding source, successful source reconstruction and isolated extracted smoke. The owner’s .md app was replaced with that verified app while preserving its profile. No public repository, delivery, release or deployment is claimed.

**Previous beta.1/build24; local candidate verified:** [exact clean source, ZIP identity and isolated checks](M5_BETA1_CANDIDATE.md). Prepared from `82df517`; integrated in [PR #106](https://github.com/olelbis/foldmark/pull/106) as `cfc9999` on 5 December 2026. Artifact identity is unchanged. No delivery or downloaded second-Mac acceptance.

## Historical schema 1/2 instructions and artifact records

The remaining procedure/material tables describe the historical proprietary producer and exact archives only. New GPL source selects schema 3 and [the new source-companion contract](GPL_DISTRIBUTION.md); it must not use the NDA/stable agreements below. Canonical legacy templates are preserved to verify old archives.

The owner authorized proprietary evaluation and confirmed co-creator consent on 25 November 2026. This does not authorize public publication or delivery before completing the NDA fields/signatures. Earlier MIT/GPL builds cannot simply be relabeled. The supported reference baseline remains Apple Silicon/macOS 26.7.3; a lower binary deployment target does not expand that support.

The alpha.19/build-19 wrapped-image Save As correction merged in [PR #96](https://github.com/olelbis/foldmark/pull/96); a clean alpha.19 ZIP from `67f9639` is now locally prepared and verified, as [recorded below](#clean-alpha19-local-preparation). The preserved alpha.18 artifact does not include that fix. No delivery or publication has occurred. [Safety evidence](M3_DOCUMENT_SAFETY_REVIEW.md#27-november-follow-up-wrapped-image-save-as).

## Local beta/stable adaptation — alpha.20 / build 20

The [new local producer contract](M5_BETA_STABLE_PACKAGING.md) supports explicit beta evaluation and future stable-use packaging, integrated through [PR #98](https://github.com/olelbis/foldmark/pull/98) on 30 November 2026. New receipts use explicit distribution policy/schema 2; legacy alpha records/archives retain schema 1. The latest real clean ZIP is now GPL beta.2/build25 from `f6d1be5`, using schema 3 and explicit ad-hoc evaluation policy. [Exact identity and checks](M5_BETA2_CANDIDATE.md). No Developer ID candidate, stable grant or Apple submission has been produced.

## Local packaging command — alpha.18 / build 18

Merged in [PR #93](https://github.com/olelbis/foldmark/pull/93) as `75c00c5` on 27 November 2026; the owner confirmed integration. The recorded local REVIEW validation remains tied to its actual pre-merge source snapshot. No PR CI ran while Actions was disabled.

`scripts/private_package.py` uses Python's standard library, local Git, Go and macOS codesign inspection. It has three actions: record reviewed build inputs, create a new allowlisted ZIP, and verify archived bytes against an independently supplied checksum. It never uploads, invokes GitHub, runs Actions, launches the app, signs a bundle or authorizes private delivery. Alpha.18/build 18 numbers this significant workflow change; the current locally prepared package is GPL beta.2/build25 from clean `f6d1be5`, with [identity and results](M5_BETA2_CANDIDATE.md). The earlier alpha.18 identity remains historical. Earlier identified ZIPs remain preserved.

Use a clean checkout for delivery preparation. Build with the pinned toolchain and `make desktop-private`; this omits source maps and local Go user paths. Curate the exact runtime notices and put the four legal texts below in the new app's `Contents/Resources/Legal/` before its final ad-hoc signing. Verify that new bundle separately. Never modify an already distributed app or ZIP to do this. Preparing/signing the app, curating third-party license texts and reviewing the NDA PDF are upstream human-reviewed inputs, not activities this packager silently substitutes for.

Create a separate private materials directory containing these exact reviewed filenames:

| File | Required evidence / boundary |
| --- | --- |
| `LICENSE-FOLDMARK.txt` | Exact `LICENSE` bytes from the selected application source commit |
| `BRAND-TERMS.txt` | Exact `assets/brand/TERMS.md` from that commit |
| `TERMINI-TEST-PRIVATO.txt` | Exact `docs/PRIVATE_TEST_TERMS.md` from that commit |
| `THIRD-PARTY-NOTICES.txt` | Curated complete upstream license/NOTICE texts for the exact shipped runtime graph |
| `COMPONENTS.json` | Reviewed inventory with name/version/scope/noticeFiles and matching entries in the notice text |
| `NDA-TEST-PRIVATO-da-compilare.pdf` | Reviewed reference PDF, identified with the actual selected build; an unsigned template is not acceptance |
| `NDA-TEST-PRIVATO-editabile.txt` | Matching reviewed editable text containing exact version, build number and full source SHA |
| `Esempio.md` | Reviewed disposable sample, never personal/customer content |

All four legal texts must already match their copies in the signed app. The notice/inventory gate checks declared entries and byte integrity; it does **not** reconstruct the runtime dependency closure, establish legal completeness, inspect signatures on agreements or prove PDF/text semantic equivalence. Reuse prior curated notices only after checking the exact binary/frontend graph is unchanged; reassess on dependency/build changes. The owner remains responsible for legal parties, recipient approval, signed documents and the private handoff. No reference NDA or checksum constitutes authorization.

### Record the exact inputs

From the repository root, after the new build and input review, with paths outside the repository for the record/output:

```sh
python3 scripts/private_package.py record \
  --app /absolute/path/to/new/Foldmark.app \
  --materials /absolute/path/to/reviewed-materials \
  --output /absolute/path/to/BUILD-RECORD.json
```

The record requires a clean current source checkout. It checks version/build against Git source and the bundle plist, thin arm64 Mach-O, exact executable hash, embedded clean source marker, private `-trimpath` metadata, absence of `/Users/` path strings and the `sourcesContent` marker used by Vite source maps, strict ad-hoc signature, selected material hashes and canonical legal bytes. The source marker and local record are consistency checks within this trusted build process, not cryptographic proof of source-to-binary equivalence. Input app directories/resources are allowlisted; symlinks, extra developer files, unrecognized directories and missing files are rejected. A future intentional bundle layout change needs an explicit allowlist review.

The record is created exclusively; an existing file is never overwritten. Recording cannot certify a dirty review build as clean. The original alpha.17 manifest can serve as its legacy reviewed build record for local REVIEW checks because it binds those same app/material hashes to its clean source; it is not reusable as the identity of another app.

### Create and verify the private archive

```sh
python3 scripts/private_package.py create \
  --app /absolute/path/to/new/Foldmark.app \
  --materials /absolute/path/to/reviewed-materials \
  --record /absolute/path/to/BUILD-RECORD.json \
  --output /absolute/path/to/new-private-output

python3 scripts/private_package.py verify \
  /absolute/path/to/new-private-output/Foldmark-VERSION-BUILD-arm64.zip \
  --sha256 OWNER_SUPPLIED_EXPECTED_ZIP_SHA256
```

The output directory must not exist and must be separate from the repository/app/materials. The command checks the reviewed input hashes again, copies only allowed regular-file bytes, and generates build-labeled README/report instructions from [PACKAGE-README.txt](private-package/PACKAGE-README.txt) / [PACKAGE-REPORT.txt](private-package/PACKAGE-REPORT.txt). Extra unrelated material files are not read or copied. Source repository, developer tools, source maps, user configuration, personal recent history and recovery drafts are not package inputs.

The ZIP includes the exact canonical [UPDATE-RECOVERY.txt](private-package/UPDATE-RECOVERY.txt), with a README pointer, plus all curated materials and the unchanged signed app. `MANIFEST.json` covers **every** other archived file and records application identity separately from packaging-source SHA/dirty/tree digest and Python/zlib version. Output files are ZIP + an external `.zip.sha256` only. The containing directory is private (0700); build/input paths are not placed in the manifest. After self-verification the complete pair becomes visible through one directory rename; a concurrent nonempty output is not replaced. Staging is temporary and existing output is never reused or deleted.

The verifier rejects duplicate/case-colliding members, traversal/unexpected paths, symlink/unsafe modes, encrypted/oversized content, missing/unlisted/altered payloads, a stale guide, mismatched app/source/legal identity or false delivery provenance. It reads archive members without extracting them. Use the verifier from the packaging revision recorded in the manifest: the canonical-guide check intentionally rejects a guide that differs from that source snapshot. The external expected SHA-256 must come from the owner's reviewed handoff, not merely a recomputed hash of an unknown ZIP.

## Update and recovery instructions in every future ZIP

Guide staging, README linkage and complete manifest verification are now part of `create`/`verify`; the former manual guide-copy/hash snippet is superseded by this command. [M5 recovery evidence](M5_PRIVATE_UPDATES.md) retains the original alpha.16 ↔ alpha.17 verification. Packaging a guide does not verify any additional downgrade pair. Review document/draft formats and user-data locations before extending its claims.

## Private stable signing boundary

The [M5 private installation/signing proposal](M5_PRIVATE_INSTALLATION.md) retains Developer ID/notarization as the normal stable target, pending owner prerequisites and actual signed-candidate acceptance. The [alpha.20 local adaptation](M5_BETA_STABLE_PACKAGING.md) adds separate policies without relaxing the alpha guard: expected Team ID supplied independently, strict Developer ID/runtime/timestamp/debug checks and ticket validation on reconstructed bytes. Real signed-candidate acceptance and owner-approved canonical stable terms remain pending. The original alpha.18/19 archives do not establish those new checks, and `--review` bypasses none of them.

## Reproducibility and review mode

Sorted members, fixed ZIP timestamps (1980), normalized regular-file permissions (0755 executable, 0644 other files) and stable JSON remove filesystem paths/mtime and wall-clock variation. Given identical app/material/template/source bytes and Python/zlib versions, repeated packaging produces byte-identical ZIPs in different output locations. This is **archive reproducibility**, not a claim of bit-identical recompilation, Apple signing or legal-document generation. Changing tracked or untracked source changes the recorded source digest; changing package bytes after delivery requires a new approved identity under [release policy](RELEASES.md#internal-development-versions).

For a local test only, append `--review` to `create`. It may use an older clean application record and/or dirty packaging checkout. The filename/root gain `REVIEW-`, README says **NOT FOR DELIVERY**, and manifest purpose is `local-review-not-for-delivery`, retaining the actual source/dirty identity. Review mode never relaxes app/material hashes, signature, source/version, allowlist or legal consistency. It is not a way to release a dirty app or relabel alpha.17 as alpha.18.

The original alpha.15/16/17 ZIPs are preserved and do not gain new instructions retroactively. The original tooling review created REVIEW-only fixtures; the later clean alpha.18 local preparation is recorded below, without delivery approval. Existing alpha.17's 19-file manifest predates the canonical update guide; new output has 20 covered payload files with the current bundle layout. Never overwrite an earlier distributed artifact with changed bytes under the same approved identity.

## Validation and remaining gates

The local unit/integration checks use synthetic disposable bundles for error paths and the original identified alpha.17 materials for native-signature/archive validation. Run the Python suite and executable-line trace without Actions:

```sh
python3 -m unittest discover -s tests -v
python3 -m trace --count --missing --coverdir /absolute/path/to/trace-output \
  --module unittest discover -s tests -p test_private_package.py -v
```

Tests exercise reproducible output, input drift, wrong app/source/legal metadata, output preservation, dirty/review separation, signature requirements, source edits during staging and hostile archive members. Native preparation is macOS-only; synthetic tests do not replace checking actual extracted app permissions/signature. [Work log](WORK_LOG.md) records PR #93's exact local results and evidence. No new application coverage is inferred from Python tooling coverage.

Local validation on 27 November 2026: **29 Python tests pass** (19 packaging-boundary tests plus 10 existing site tests), with **99.61% executable-line coverage** of the new tool (258/259, standard-library trace; no application coverage claim). The fresh native-tag `TestVersionMetadata` check passes for alpha.18/build 18. Two final-code REVIEW runs on the original alpha.17 inputs produce identical ZIPs in separate directories; independent extraction, strict signature and isolated native `-smoke` pass. The output carries 20 payload hashes and 36 notice groups. Original alpha.16/17 ZIP checksums remain unchanged. Actual source/dirty identity and SHA-256 are in the work log; this is local tool/artifact validation, not clean alpha.18 delivery acceptance.

## Clean alpha.23 local preparation

On 2 December 2026 the owner authorized freezing the fixes, preparing all private materials/checks and recording their identity in the same PR. This package is built from clean topic commit `a8a1d6963a0a362d98d9b07d2d1e5152727b623c`, now contained in main through [PR #104](https://github.com/olelbis/foldmark/pull/104), merge `044c681`. The merge does not rebuild or relabel the archive. It includes PR #103's alias/conflict and expanded-JSON recovery fixes plus the [mouse menu/code-selection correction](M4_POINTER_SELECTION.md). No alpha.22 ZIP was made.

| Field | Exact local artifact |
| --- | --- |
| App | `v0.1.0-alpha.23`, build `23`, arm64 |
| Application and packaging source | `a8a1d6963a0a362d98d9b07d2d1e5152727b623c`, clean; `dirty=false` |
| ZIP | `Foldmark-0.1.0-alpha.23-build23-arm64.zip` |
| ZIP bytes / SHA-256 | 12,084,301 / `4427f96e31f0f215657bc6e4c9c7d2e83f954ccd4e202febecabb91908be6ea1` |
| Executable SHA-256 | `d50dd2fdd92c139579c824927d4a319fc3561cbd0514e3befa843c4ee82874c2` |
| Manifest | Schema 2, ad-hoc evaluation; 20 payload hashes, 36 notice groups |

The private frontend build (`FOLDMARK_PRIVATE_PACKAGE=1`) and production Go build (`-trimpath`, desktop/wv2runtime.download/production tags, existing macOS26.7.1/UniformTypeIdentifiers flags) write only to separate staging using the normal bundle layout. They do not overwrite the owner's associated app. Go1.27.4, pnpm11.25.0, Node24.19.0 and Python3.14.6 were used; the reference host is arm64/macOS26.7.3 (25G342). Existing engine/bundle/linker warnings remain recorded.

Non-REVIEW record/create/verify pass; two records and two ZIPs are byte-identical. Independent ditto extraction verifies all20 payloads, executable/source/plist/arm64 identity and strict ad-hoc signature. The extracted app passes native `-smoke` with temporary Go/Foundation/WebKit homes and a sandbox denying the real user home; a Foundation probe confirms the temporary home. The exact extracted binary scan reports no vulnerabilities. Existing source-level application test/coverage evidence is reused, not relabeled as new packaged-chooser acceptance.

All12 Go runtime modules match the actual executable and prior graph; frontend/module locks are unchanged. Reconstructed36-group inventory/full notices are byte-identical to reviewed alpha.21 materials. Application/tool module integrity passes. Three canonical source legal texts and notices match inside/outside the signed app. The reference NDA PDF/text identifies alpha.23/build23, exact source/ZIP name and 2 December2026; all three pages are rendered/visually checked, clauses unchanged and names/signatures blank. Canonical update/recovery instructions, README/report, sample, manifest and external checksum are included; no user profile, backup or recovery draft is an input.

The owner's working app remains the separately accepted dirty alpha.23 `1fe0d384d853-dirty`, executable `3d56c3a2fa3449a289a8b2f51f829e7cf71aa7ad0806756cb8325d1e2bd498f4`. It was not replaced during packaging. The owner's successful menu/selection trial certifies that local app, not this exact clean ZIP. Original alpha.20/21 ZIPs remain unchanged. No alpha.23 transition pair, Developer ID/notarization, owner packaged-app acceptance, second-Mac result, delivery/publication or stable acceptance is inferred. Earlier builds may reject large expanded JSON drafts; resolve work in its producing version before switching.

## Clean alpha.21 local preparation

Evidence integrated in [PR #101](https://github.com/olelbis/foldmark/pull/101). Prepared locally from clean `342424f89a0240c29a487de985db0e85ebd0cca8`, including PR #100's actionable table-edit refusal. No handoff/publication or new downgrade compatibility is implied.

- ZIP SHA-256: `f9c97745b60329f6f720a44f33940e508a99297148d25d1a63bc9b99e4945051`; 8,567,866 bytes.
- Executable SHA-256: `a4937148124b79059d103d84aa56cfcd43169030c9853b17b4411e5f678ad0a5`.
- Alpha.21/build 21, arm64, schema 2, ad-hoc evaluation; application/packaging source clean. 20 payload hashes and 36 notice groups.
- `make desktop-private`, record/create/verify and repeated byte-identical ZIP pass. Node 24.19.0 was used after the app-bundled Node failed to load the native build binding.
- Independent extraction, strict signature, plist/source/hash checks and isolated extracted native smoke pass. Temporary Go/Foundation/WebKit homes and sandbox deny real-home access. Alpha.20 ZIP is unchanged.
- Exact executable scan finds no vulnerabilities. No full application suite is repeated. Existing PR #100 evidence is reused.
- Reference NDA PDF/text updated; three pages reviewed. Clauses unchanged and identities/signatures blank.

## Clean alpha.20 local preparation

On 30 November 2026, the owner authorized a local alpha.20 ZIP from clean main `ec876c1fa421b46a35489b25bc0d2e81dfa30cbc`, after PR #98 integration. This includes the alpha.19 wrapped-image Save As correction as well as the alpha.20 producer. Preparation required no source changes or branch and left main clean. [PR #99](https://github.com/olelbis/foldmark/pull/99) records this artifact and the issue #12 update; the owner confirmed its merge as `17c17a3` on 30 November 2026. This documentation integration does not rebuild or relabel the artifact, authorize handoff or certify downloaded second-Mac acceptance.

| Field | Exact local artifact |
| --- | --- |
| Application | `v0.1.0-alpha.20`, build `20`, Apple Silicon / arm64 |
| Application and packaging source | `ec876c1fa421b46a35489b25bc0d2e81dfa30cbc`, clean; packaging `dirty=false` |
| ZIP | `Foldmark-0.1.0-alpha.20-build20-arm64.zip` |
| ZIP bytes | 8,567,772 |
| ZIP SHA-256 | `f256f164372e7fc6e45c88bb770b2d07dccd1ab59999ca11d760a8c527964f52` |
| Executable SHA-256 | `83572017357f2d3e9777ddf5ffec4026aeaee714365f653e43705fbcaa84c9b9` |
| Manifest | Schema 2; 20 payload hashes, plus the manifest itself; 36 component notice groups |
| Distribution | `signing=adhoc-evaluation`, `purpose=evaluation`; package purpose `private-evaluation-preparation` |
| Local host/tools | macOS 26.7.3 (25G342), arm64; Go 1.27.4, pnpm 11.25.0, Python 3.14.6; Node 24.22.3 versus pinned 24.19.0 warning retained |
| Signing/status | Ad hoc only; no Developer ID/notarization, delivery/download URL or second-Mac acceptance |

`make desktop-private`, explicit-policy `record` and `create`, and `verify` succeed without `--review`; two records and ZIPs are byte-identical in separate output paths. Native source markers, private trimpath/no embedded source-map/user-path checks, policy-specific instructions and all manifest payload hashes pass. Independent `ditto` extraction verifies actual plist build 20/product 0.1.0, arm64/clean-source/executable identity and strict ad-hoc signature. The extracted app passes native `-smoke` under separate HOME/Foundation/WebKit homes; an actual `NSHomeDirectory` probe confirms isolation and sandbox denies the real user home. No personal documents, history or recovery drafts are involved. This documentation update rechecks size/checksum and the full read-only verifier without rebuilding or claiming another native run.

The exact included executable vulnerability scan reports **No vulnerabilities found**. Preparation's audit and app/Wails-tool module integrity pass; the documentation branch's immediate mandatory audit also reports no known vulnerabilities. App/CLI module graphs and frontend lock graph are unchanged from alpha.19; all 12 Go runtime modules match the actual executable. Reconstructed 36-group inventory/notices match prior curated inputs byte for byte. This is not a new full legal/runtime-support audit; actual build warnings remain in the preparation log.

The new NDA PDF/editable reference identifies alpha.20/build 20, full source SHA, exact ZIP name and current date. All three pages were rendered and visually reviewed; legal clauses are unchanged and names/signatures remain blank. The package includes canonical recovery guidance, labeled README/report, sample, inventory/notices, manifest/checksum and matching legal resources inside/outside the app. Unsigned reference material is not acceptance or delivery permission; no private PDF/binary attachment is posted to issue #12.

Original alpha.16/17/18/19 ZIP hashes remain unchanged. The alpha.19 source-test Go measurements and alpha.17 frontend coverage/native captures keep their actual labels; alpha.20 tool tests/trace remain distinct from this package smoke. **No alpha.20 upgrade/downgrade pair is verified**; the recovery guide retains only the original alpha.16 ↔ alpha.17 evidence. Actual authorized handoff, downloaded second-Mac, real-use/co-creator, stable legal/Developer ID/candidate acceptance and final performance gates remain open. [Issue #12](https://github.com/olelbis/foldmark/issues/12) identifies this future candidate without authorizing its delivery.

## Clean alpha.19 local preparation

On 27 November 2026, the owner authorized local preparation from clean main `67f9639f1075eac4166715508be69c17bc119af6`, after PR #96 integrated the wrapped-image Save As correction. Build and packaging left the source clean; no branch or source edit was needed for preparation. [PR #97](https://github.com/olelbis/foldmark/pull/97) records this artifact and the issue #12 update; the owner confirmed its merge as `b87d679` on 27 November 2026. This documentation integration does not rebuild or relabel artifact bytes, authorize delivery or certify second-Mac acceptance. The alpha.18 section below remains historical and its ZIP is unchanged.

| Field | Exact local artifact |
| --- | --- |
| Application | `v0.1.0-alpha.19`, build `19`, Apple Silicon / arm64 |
| Application and packaging source | `67f9639f1075eac4166715508be69c17bc119af6`, clean; packaging `dirty=false` |
| ZIP | `Foldmark-0.1.0-alpha.19-build19-arm64.zip` |
| ZIP bytes | 8,567,746 |
| ZIP SHA-256 | `c4e9ba3ae303f9b37ef5e2b4604f0be25b7401ea062421605f206683e5ba5375` |
| Executable SHA-256 | `29336e9e1b33c7dee592d6421cba69ab3ae9bc9d7984ee951447766af86fa733` |
| Manifest | 20 payload hashes, plus the manifest itself; 36 component notice groups |
| Local host | macOS 26.7.3 (25G342), arm64 |
| Tools | Go 1.27.4, pnpm 11.25.0, Python 3.14.6; Node 24.22.3 versus pinned 24.19.0, with the known engine warning retained |
| Signing | Ad hoc; no Developer ID or Apple notarization |
| State | Prepared and verified locally only; no delivery/download URL or second-Mac acceptance |

`make desktop-private`, `record`, `create` and `verify` succeeded without `--review`; two records and two ZIPs are byte-identical in separate output directories. Independent `ditto` extraction verified all 20 payload hashes, actual build-19/product-0.1.0 plist, arm64/clean-source identity, executable hash and strict ad-hoc signature. The extracted executable completed native `-smoke` with separate Go/Foundation/WebKit homes; an actual `NSHomeDirectory` probe confirmed isolation and the inherited sandbox denied the real user home. No real documents, history or drafts were used. The checksum/size and full read-only archive verifier were rechecked for this documentation update without rebuilding.

The exact included executable's `govulncheck` scan reports **No vulnerabilities found**. Preparation's frontend audit and app/Wails-tool module integrity checks pass; this branch's immediate mandatory audit also reports no known vulnerabilities. App/tool Go modules and frontend lock graph are unchanged from alpha.18; all 12 Go runtime modules match the exact binary. Reconstructed 36-group inventory/full notices are byte-identical to the prior curated materials. No complete new legal/CLI-source audit or application coverage campaign is claimed. The known Node and duplicate `-lobjc` warnings remain recorded.

The package includes canonical update/recovery guidance, build-labeled README/report, sample, manifest/external checksum, proprietary/evaluation/brand terms and notices inside/outside the app. NDA PDF/editable text identify alpha.19/build 19, full source SHA and exact ZIP name. Only these identity fields changed; legal clauses are unchanged and names/signatures remain blank. All three PDF pages were rendered and visually checked; the renderer emitted a Fontconfig warning but completed successfully. An unsigned reference model is not acceptance or recipient authorization; no legal document or binary is uploaded with this metadata update.

The [alpha.19 save-safety results](M3_DOCUMENT_SAFETY_REVIEW.md#27-november-follow-up-wrapped-image-save-as) retain their actual pre-merge source/build and Go measurements (84.78% overall, 90.41% critical); frontend coverage/native captures retain alpha.17 identity. This clean package smoke is distinct from those source tests. Original alpha.16/17/18 ZIP hashes remain unchanged. **No alpha.19 upgrade/downgrade pair has been verified**: the canonical guide retains only original alpha.16 ↔ alpha.17 evidence. Actual handoff, signed agreements, downloaded second-Mac check, co-creator/real-use and final stable signing/performance gates remain open. [Issue #12](https://github.com/olelbis/foldmark/issues/12) tracks the future authorized test; recording this artifact grants no delivery or publication permission.

## Clean alpha.18 local preparation

On 27 November 2026, the owner authorized local preparation from clean main `756a3372a273f5c4506e2855c8146afb8d86256c`, including updated reference legal materials and native smoke. No source file, branch, commit, push, PR, handoff, public asset or Actions run was needed for that preparation. [PR #94](https://github.com/olelbis/foldmark/pull/94) records these results and the issue #12 update; the owner confirmed its merge as `26717cf` on 27 November 2026. This documentation integration does not rebuild or relabel the artifact bytes. [Issue #12](https://github.com/olelbis/foldmark/issues/12) remains open for the authorized downloaded second-Mac check.

| Field | Exact local artifact |
| --- | --- |
| Application | `v0.1.0-alpha.18`, build `18`, Apple Silicon / arm64 |
| Application and packaging source | `756a3372a273f5c4506e2855c8146afb8d86256c`, clean; packaging `dirty=false` |
| ZIP | `Foldmark-0.1.0-alpha.18-build18-arm64.zip` |
| ZIP bytes | 8,567,264 |
| ZIP SHA-256 | `7a9209ec3ad246aa7042963140af8e7f6550eac2c6549cbd399897240fd0f18e` |
| Executable SHA-256 | `45a92e1c285ccd870188e5ba6fe86221258bf194fce4489d58eacf7e6b4c8d0b` |
| Manifest | 20 payload file hashes, plus the manifest itself; 36 component notice groups |
| Local host | macOS 26.7.3 (25G342), arm64 |
| Tools | Go 1.27.4, pnpm 11.25.0, packager Python 3.14.6; Node 24.22.3 versus pinned 24.19.0, with the existing engine warning retained |
| Signing | Ad hoc; no Developer ID or Apple notarization |
| State | Prepared and verified locally only; no delivery/download URL or second-Mac result recorded |

The actual `make desktop-private` build left the source checkout clean. `record`, `create` and `verify` succeeded without `--review`; a second run produced an identical build record and ZIP byte for byte in a different output directory. Independent `ditto` extraction checked all 20 manifest payload hashes, build-18 plist, arm64/clean-source identity, unchanged executable bytes and strict signature. The extracted app completed `-smoke` using separate Go/Foundation/WebKit homes and an inherited sandbox denying the real user home. No real documents, recent history or drafts were used.

The exact packaged executable scan reports **No vulnerabilities found**. The fresh frontend audit reports no known vulnerabilities; both app and Wails-tool module integrity checks pass. Go module/lockfile and frontend dependency graphs were compared with the preceding identified package; the actual executable's 12 Go runtime modules match the collected graph. The 36-group inventory and complete notice texts were reconstructed and match the unchanged pinned inputs. This does not claim a new full application/CLI source-scan campaign, new app coverage measurement or complete legal audit. The existing linker warning about duplicate `-lobjc` remains recorded alongside the Node warning.

The package includes canonical update/recovery instructions, build-labeled README/report, disposable sample, manifest/checksum, proprietary/evaluation/brand terms and exact notices (also inside the app). Its reference NDA PDF/editable text now identify alpha.18/build 18, full source SHA and exact ZIP name. All three PDF pages were rendered and visually checked; legal clauses are unchanged and identity/signature fields remain blank. The unsigned model is not acceptance or recipient authorization. Do not attach private agreements or package files to an issue as part of recording this evidence.

Original alpha.16/17 ZIP hashes were rechecked unchanged; previous builds remain separately identified. The earlier PR #93 REVIEW checksum and its dirty tooling snapshot are historical test evidence, not the checksum/source of this clean artifact. No alpha.18 upgrade/downgrade pair was tested: the existing recovery guide still certifies only its bounded original alpha.16 ↔ alpha.17 scenario. Local clean preparation does not close actual handoff, co-creator review, real-use, second-Mac, final stable installation/signing or performance gates.

Before any delivery, inspect the actual ZIP/file list and external checksum, verify an independent extraction/signature, run the extracted app's disposable `-smoke` and relevant package/compatibility checks, and retain the exact scan results. A local packaging test does not close downloaded-app acceptance on a second Mac in issue #12, legal authorization, normal stable signing/notarization or the stable gates. Use the per-app macOS Privacy & Security opening flow for trusted ad-hoc builds; never disable Gatekeeper or remove quarantine globally.

Actions remains disabled through 7 December 2026 inclusive. Do not automatically re-enable afterward without a verified hard zero-overage limit or a new owner instruction. No public release/tag, source publication, download/site deployment, license/visibility change or paid workflow execution is authorized.
