# Local public-source beta.2/build25 candidate

**Current public-beta policy, 7 December 2026:** [beta.2/build25, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

**7 December 2026 — verified locally, not published.** The owner authorized **only the initial local snapshot commit** with GitHub/noreply identity, then completion of the app ZIP, GPL sources, checksums and isolated smoke. That one commit was created. No private-branch commit, push, PR, tag, remote, repository/Pages/protection change or publication was performed. The working app and real data remain outside the test area.

**Documentation integrated:** [PR #110](https://github.com/olelbis/foldmark/pull/110) merged on 7 December 2026 as `61c1cc98bcb20d043934739c4c6a97060438ba90`, containing head `62436c0` with the same file tree. No PR checks or merge workflow runs are recorded; the local evidence below retains its original scope. This private documentation merge does not publish the separate snapshot or any artifact.

## Exact identity

| Field | Verified local value |
| --- | --- |
| Product / build / architecture | v0.1.0-beta.2 / 25 / arm64 |
| Public-source commit | `f86ce951f5242c1f84a746357cb49710655e6e50`, clean |
| Git tree | `53666f19b587495191ce893c435dae13bd866b5f` |
| History / identity | One root commit, no parents; GitHub noreply metadata; later uploaded unchanged to the private foldmark-public destination |
| First-party source files | 373, selected from clean private base be5b260 with reviewed public README override |
| App ZIP | Foldmark-0.1.0-beta.2-build25-arm64.zip |
| App ZIP bytes / SHA-256 | 99,177,592 / `65e17d71914a96979d5fc1283613a48630cf87f48ed2d74d36665d476f55f774` |
| Executable SHA-256 | `d9ce008f1b2be72b1d1d56822be0b8f4f16347e643ef55028ce95452195cc25e` |
| SOURCE-CODE.zip bytes / SHA-256 | 91,585,032 / `41768348a1c79df84ca42dded0d794f82408813c2dffed1b5aa01d9494113964` |
| Full source archive | 18,548 regular files, 240,615,818 uncompressed bytes, 36 component groups |
| Distribution | Schema3; GPL-3.0-only; signing=adhoc-evaluation; purpose=evaluation |
| Integrity payload | 20 manifest hashes; external app/source checksum files |

Local root: output/foldmark-public-beta2 in the separate preparation workspace. App ZIP/checksum are under package/; source ZIP/checksum/receipt and reviewed legal inputs under materials/. RELEASE-ASSETS.json enumerates the exact eligible local assets, including installation guide and filled local release notes. Do not upload the workspace, its .git/cache/input/evidence directories or any private backup. A manifest is consistency evidence, not publication approval or a cryptographic source-to-binary attestation.

## Source freeze and GPL boundary

The independent snapshot imports file bytes/modes, **no private Git history/alternates**; there was no remote at freeze, and the same root commit was subsequently pushed only to the new private destination. The initial local snapshot commit is the only commit in that independent repository; the later private documentation commit/PR is separately authorized below. Runtime sources and native/frontend/tool locks retain the earlier beta.2 graph; this is documentation/source-origin preparation, not a new app feature/version. Public feedback uses GitHub only; no personal contact address is introduced. Existing 67 screenshot/privacy evidence is reused with identical bytes; first-party home-path/email/secret-prefix checks have no finding within the recorded scope. Required upstream notice identities remain intact.

The first-party source archive is compared against all 373 staged Git blobs and then against the actual selected commit by record/create/verify. No first-party node_modules, .git, ignored local configuration, real document, profile/draft or signing secret is gathered. Mandatory branch-opening audits passed both immediately after the private topic branch and immediately after initialization of the independent local main branch, without exceptions. The snapshot audit populated ignored node_modules from the retained pnpm store; that installed cache is excluded from source/archive.

Initial whole-tree Git whitespace checking found only inherited TS EOF and intentional Markdown hard-break fixture spacing, byte-identical to be5b260. No test fixture or unrelated app code was changed to suppress those findings; the initial check is not described as passing. Normal private-branch diff checks remain separate.

Canonical GPL text/brand terms/source guide, full upstream notices, inventory and disposable sample are present inside/outside the signed app as required. No NDA, expiry or bespoke software-use agreement. SOURCE-RECORD.json binds the clean public-root commit and source checksum to all 36 groups. The earlier f6d1be5 app/source archives retain their exact prior bytes/identity and are not relabeled.

Only verified third-party source is reused from the old source archive; its old project tree is not imported. All reused upstream bytes match that exact archive, except the project-owned reconstruction recipe/README, which now obtains sourceRevision from the accompanying receipt (or an explicit argument), not a hardcoded private commit. Frozen upstream repository fixtures named node_modules are source, not a local cache; they retain their original bytes/notices. Preferred upstream TS/grammar/JS and full native/runtime source are included. No claim that every upstream frontend package was regenerated, the entire tooling install was offline, compiler binaries/System Libraries are shipped, or legal ownership independently certified.

## Actual build and verification

- Host Apple Silicon/macOS 26.7.3; Go 1.27.4, pnpm 11.25.0, child Node 24.19.0 confirmed. Private TypeScript/Vite assets and direct native production build use -trimpath, desktop/wv2runtime.download/production tags, 26.7.1 CGo flags with UniformTypeIdentifiers, and actual f86ce951f524 revision injection. Go metadata confirms vcs.modified=false. Existing launcher, >500kB bundle and duplicate-lobjc warnings retain their limited scope.
- Clean public source/record/create/verify pass with explicit ad-hoc evaluation/schema3/GPL policy. Independent extraction checks every payload hash, source binding, version/build/plist/arm64, executable permissions and strict signature. Two records and two app ZIPs are **byte-identical**. Source ZIP checksum is separately verified.
- A fresh extraction of this exact SOURCE-CODE.zip reconstructs Foldmark with the included recipe and receipt-derived revision, supplied frontend JS/types plus preferred upstream sources, local replacements for all twelve shipped native modules and GOPROXY=off. No private Git object is required; -buildvcs=false reconstruction is a proof executable, not the official package or a bit-identical recompilation claim. Both the extracted package and reconstructed executable pass native smoke.
- Smoke uses temporary HOME/CFFIXED_USER_HOME/TMPDIR and an inherited sandbox denying reads/writes under the real owner home. A compiled Foundation probe resolves the temporary home. Mounted webview, Unicode edit, mode/history, native disposable save/reopen, images/export and templates/snippets/unsaved-choice bridge pass. No real-profile acceptance is inferred from this isolation.
- Govulncheck on the **exact extracted executable** reports No vulnerabilities found; no binary upload. Module/tool integrity was checked and unchanged app evidence is reused at its original scope. No new general regression series, coverage claim, CI run or performance benchmark.
- Recipient-local codesign --force --sign - --timestamp=none and strict verification pass on a disposable extracted app copy. That signed copy is byte-identical to the already-smoked app, so no duplicate native run is claimed. No Developer ID, notarization, certificate/key purchase or Apple submission. Downloaded Gatekeeper/second-Mac acceptance remains open.

## Preservation and review state

Installed owner executable/plist and historical app/source ZIP hashes match the captured pre-task baseline. No installed app launch/replacement or real document/profile/draft/setting operation was performed. No association-setting operation was called; a post-task read-only disposable-file handler lookup is retained only in local evidence. No per-task prior handler baseline was captured, so unchanged LaunchServices state is not certified. Do not reset the user's association based on an older chat assumption.

The new repository now exists privately and main protection is applied/read back; Actions and site deployment remain disabled. Private vulnerability reporting, public visibility, release and Pages activation are still pending. The [later experimental launch decision](M5_EXPERIMENTAL_BETA2_LAUNCH.md) explicitly defers the listed normal-use/co-creator/second-Mac checks for beta.2 without marking them passed or waiving stable gates. Owner/co-creator normal-use/syntax acceptance, downloaded second-Mac and final stable performance keep their actual open status. Existing update/rollback instructions certify only their documented version pair; no arbitrary downgrade is inferred.

The owner subsequently authorized a private documentation-only commit, push and one PR requesting duckbreast review. This authorization covers this record, work log, README, roadmap and publication-plan cross-references only; the frozen public-source repository and local package bytes remain unchanged. CI and merge are owner-controlled. No publication, public-source push, artifact upload, tag or deployment is authorized. SECURITY.md, known limits, GPL/brand/dependency boundaries, site/real screenshot and coverage labels reviewed: no support expansion, new visual-control change or additional policy update is needed for this package preparation. Public README/site still honestly label the unpublished candidate; filled local release notes are a sidecar, not a mutable change to frozen source.
