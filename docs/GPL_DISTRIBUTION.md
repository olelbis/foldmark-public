# GPL distribution and corresponding source

**Current public-beta policy, 7 December 2026:** [Current release, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

**7 December 2026 — local beta.2/build25 preparation.** Original code/documentation is GPL-3.0-only; [identity terms](../assets/brand/TERMS.md) remain separate. The first [GPL beta.2 local archive and source reconstruction](M5_BETA2_CANDIDATE.md) are now verified; delivery and publication remain unauthorized. The archive retains this guide’s exact bytes from its selected source `f6d1be5`, before this later documentation update. This guide is also the canonical SOURCE-INSTRUCTIONS.txt in new GPL packages.

## Recipient rights

You may run, study, modify and redistribute GPL-covered software, including commercially, under the included GPLv3. No 90-day expiry, evaluation-only use, noncommercial restriction, signed NDA, deletion requirement or forwarding ban applies to that code or its corresponding source. There is no warranty except as required by law or separately offered without restricting GPL rights. See LICENSE-FOLDMARK.txt, BRAND-TERMS.txt and THIRD-PARTY-NOTICES.txt.

Maintainers seek separate owner approval before publishing new releases. Do not include credentials, personal/customer files, real drafts, private backups, signing secrets or a repository's .git history in a package.

## New package contract

GPL archive schemas 3 and 4 record `distribution.codeLicense=GPL-3.0-only` in addition to the selected signing policy and evaluation/stable lifecycle label. These labels describe engineering readiness and trust, not a time-limited copyright grant. The packager derives the licence from the selected source's canonical LICENSE, refuses mismatched contracts and retains old schema 1/2 verification for historical proprietary archives.

Reviewed materials: LICENSE-FOLDMARK.txt, BRAND-TERMS.txt, THIRD-PARTY-NOTICES.txt, COMPONENTS.json, Esempio.md, SOURCE-INSTRUCTIONS.txt (this exact guide), SOURCE-CODE.zip and SOURCE-RECORD.json. The app contains the first three legal texts plus SOURCE-INSTRUCTIONS.txt. GPL packages contain **no evaluation/stable agreement or NDA**. The notice file starts with the source-bound preamble `Foldmark third-party notices`, a blank line and `Foldmark original code: GPL-3.0-only. Third-party components retain their own licences.` followed by a newline; preserve every actual upstream notice after that preamble. A stale proprietary Foldmark preamble is refused. Build a new separately staged app; do not retrofit legal resources into an installed or already identified binary. The existing beta.1/alpha ZIPs remain historical and unchanged.

SOURCE-CODE.zip must accompany the executable package; a private GitHub URL or bare revision identifier is insufficient. Supply:

- `project/`: every tracked file from the exact selected source commit, byte-identical, including original editable code/docs/assets, Go modules/sums, frontend source/locks, Wails/build scripts/templates, this guide and licence texts. Obtain a current-tree snapshot without .git history, ignored files or worktree-only notes. Reject symlinks/unsafe paths; review sensitive metadata before handoff.
- `third-party/`: preferred source and notices for **each** component/version in the actual COMPONENTS.json, including native/runtime dependencies, frontend dependencies and any distributed build helper. Use each complete reviewed upstream source, not a notice-only stub, minified output or an unauthenticated URL. Keep directory groups distinct. General-purpose unmodified build tools/System Libraries have GPL-specific exclusions; conservatively including runtime source is allowed.
- SOURCE-RECORD.json alongside the source ZIP: `schemaVersion:1`, `codeLicense:GPL-3.0-only`, `sourceRevision:<full SHA>`, `archiveSHA256:<source ZIP hash>` and `dependencySources:[{name,version,prefix:"third-party/<unique-group>/"},…]`. Names/versions must exactly cover COMPONENTS.json. This receipt is local consistency evidence, not cryptographic source-to-binary attestation.

The verifier bounds ZIP size, checks paths/modes/case duplicates/encryption, exact committed project bytes, source checksum, required build instructions and nonoverlapping component source/notice groups. It does not prove upstream preferred-form completeness, ownership or successful recompilation. A maintainer must review those actual inputs before handoff. No new source ZIP is generated automatically from an arbitrary home/cache directory.

## Public beta publication

For the released beta.3/build 26 package, use the [current release and matching source ZIP and checksums](RELEASE_STATUS.md). The preparation notes below describe the original beta.2 launch.

The owner selected [recipient-local signing](PUBLIC_BETA_INSTALLATION.md) and GitHub-only contacts for the proposed public beta. [Publication preparation](PUBLIC_BETA_PUBLICATION.md) requires a clean privacy-reviewed public source identity and fresh matching package/source receipts; the existing f6d1be5 local archive is historical and must not be uploaded as that public candidate. Local signing is an installation choice, not a restriction on GPL rights or proof of Apple trust.

## Build and installation information

The source tree's README, Makefile, wails.json, frontend/.node-version, frontend/package.json and lockfiles identify the build. Current toolchain pins: Go 1.27.4, Node 24.19.0, pnpm 11.25.0; Apple Silicon/macOS 26.7.3 reference, technical deployment flags 26.7.1. Install unmodified general-purpose tools separately; they are not shipped as Foldmark executables.

From project/, install the pinned frontend toolchain and locked dependencies with `pnpm --dir frontend install --frozen-lockfile --ignore-scripts`. Build frontend assets before the Go embed step. `make desktop-private` reproduces the existing private trimpath configuration and writes build/bin/Foldmark.app; **use a separate source staging tree**, never the path of a working user app. The existing Go native tags, deployment/framework flags and actual revision injection are in Makefile/wails.json. Supply the included dependency source trees at their exact module/package versions when reconstructing dependencies, preserving module integrity metadata; document any source-layout preparation in the reviewed receipt/build record. No bit-identical recompilation or Apple signature is promised by matching source.

For beta.3, the complete SOURCE-CODE.zip includes the maintained `project/scripts/rebuild-from-source.py`. Use the source ZIP and source record from the same release. The native rebuild from a fresh extraction passed for beta.3/build 26.

For beta.2, SOURCE-CODE.zip also includes the tested `third-party/23-frontend/rebuild-from-source.py` and REBUILD.md: use a fresh extraction. They record local Go source replacements, legacy module descriptor preparation and exact included frontend JS/types plus preferred upstream TS/grammar sources. No all-upstream regeneration or bit-identical recompilation is claimed.

A maintainer's final rebuilt-source check must confirm those instructions against the selected complete source bundle and record the actual build command/results, any System Library/tool exclusions and any relevant Installation Information before authorizing a GPL binary handoff. Until then source inclusion/hash checks are preparation evidence only. Do not require a recipient to possess the project's signing certificate or secrets to modify/run their own build. Ordinary local ad-hoc signing and their own identity are separate from trust in the official publisher.

## Packaging commands and boundaries

Use the existing record/create/verify CLI from the repository root with separately staged app/materials/output. Choose `--signing-policy adhoc-evaluation --package-purpose evaluation` for the local prerelease; GPL is derived from source, not a flag that can relicense old bytes. Stable retains the selected Developer ID/expected-Team-ID/ticket gates, with GPL source materials rather than bespoke stable-use agreements. Preserve canonical UPDATE-RECOVERY.txt and exact archive checksums.

GPL verification checks source on archived bytes as well as record/create. New GPL ZIPs use schema 4. The internal README points to `INSTALLATION.txt`, generated from the recorded version/build/source and signing policy. The guide names the external ZIP checksum file and describes the applicable installation route. Verify checks its content against the manifest and policy. Published schema 3 ZIPs retain their original format and instructions. Use the verifier at the packaging revision named in the manifest. REVIEW markers identify unapproved project preparation; they do not retract GPL rights if the project later conveys GPL-covered copies. A signing ticket, source receipt or checksum is not owner release approval.

Before replacing any app, save pending work, quit it, back up documents/assets and user state, then replace only the app. Follow UPDATE-RECOVERY.txt; no arbitrary downgrade pair is certified. No user-data reset, automatic installation or protection bypass is required by the GPL workflow.

## Historical and project release gates

Old alpha through beta.1 packages retain their exact prior licence/material/source/checksum records. Do not claim a new GPL migration changes those bytes or constitutes new delivery/acceptance. Co-creator syntax review, downloaded supported-Mac acceptance, real-use feedback and final stable performance remain open. Repo visibility, source/binary publication, deployment, tags and releases still need the owner's explicit instruction to project maintainers. Actions remains disabled through 7 December 2026 inclusive with no automatic resumption afterward.

[GPLv3 sections 1,4–7,10](https://www.gnu.org/licenses/gpl-3.0.html) · [GNU corresponding-source FAQ](https://www.gnu.org/licenses/gpl-faq.html#UnchangedJustBinary) · [GNU NDA FAQ](https://www.gnu.org/licenses/gpl-faq.html#DoesTheGPLAllowNDA).


## Next-release source identity after the public module rename

The maintained application and tooling modules now use `github.com/olelbis/foldmark-public` and its `tools/wails` submodule. The Makefile injects the source marker into `github.com/olelbis/foldmark-public/internal/desktop.buildRevision`. This is build/import maintenance only; bundle identifier, application name, settings and recovery locations are unchanged.

For the next release, build from its own reviewed clean commit and regenerate its corresponding-source material and source receipt for that commit. Use the maintained [reconstruction script](../scripts/rebuild-from-source.py) from the source snapshot. It derives the linker package from the extracted `project/go.mod` with `go list -m` outside any enclosing Go workspace and stamps the receipt-selected revision. It uses the same component layout described above. Keep the receipt next to the extraction and run `python3 project/scripts/rebuild-from-source.py . /tmp/Foldmark-rebuilt` from the directory containing `project/` and `third-party/`.

Verify the archive checksum against the receipt before extracting. The reconstruction command reads the source revision. The packager separately validates the archive checksum, project files and dependency source inventory. Refresh canonical SOURCE-INSTRUCTIONS.txt from this guide and bind the new archive hash and revision in SOURCE-RECORD.json.

The published beta.2 tag, binaries, assets and complete corresponding-source archive remain frozen at their original source identity. Their old module declaration and matching reconstruction recipe describe that immutable build, not a module rename to apply inside the existing archive. No beta.2 package is regenerated or replaced by this maintenance.
