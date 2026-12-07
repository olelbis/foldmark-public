# App version and build identity

**GPL migration integrated in [PR #107](https://github.com/olelbis/foldmark/pull/107) on 7 December 2026 (`c5ff207`), beta.2/build25:** [current policy](../LICENSING.md) and [source/package requirements](GPL_DISTRIBUTION.md) supersede proprietary/NDA/stable-use restrictions for new builds. Historical artifact identities and results below remain unchanged. The latest local package is now [GPL beta.2/build25 from clean `f6d1be5`](M5_BETA2_CANDIDATE.md), with corresponding source, successful source reconstruction and isolated extracted smoke. The owner’s .md app was replaced with that verified app while preserving its profile. No public repository, delivery, release or deployment is claimed.

**Previous beta.1/build24; local candidate verified:** [exact clean source, ZIP identity and isolated checks](M5_BETA1_CANDIDATE.md). Prepared from `82df517`; integrated in [PR #106](https://github.com/olelbis/foldmark/pull/106) as `cfc9999` on 5 December 2026. Artifact identity is unchanged. No delivery or downloaded second-Mac acceptance.

**Integrated alpha.23/build23:** [pointer menu/code-selection correction](M4_POINTER_SELECTION.md), merged in [PR #104](https://github.com/olelbis/foldmark/pull/104) as `044c681` on 3 December 2026 (Europe/Rome). Local/native checks retain their actual build identities; the previous alpha.23 ZIP retains source `a8a1d69`; the latest local candidate is GPL beta.2/build25 from `f6d1be5`.

**Integrated alpha.22/build 22:** [save/conflict and recovery corrections](M2_LIFECYCLE_SAFETY.md), merged in [PR #103](https://github.com/olelbis/foldmark/pull/103) as `c4254b0` on 2 December 2026. The separately prepared [clean alpha.23 ZIP](PRIVATE_PACKAGING.md#clean-alpha23-local-preparation) includes these fixes; no delivery/publication is implied.

**Previous integrated revision:** alpha.21/build 21 identifies the [Visual table-selection feedback correction](M4_TABLE_SELECTION_FEEDBACK.md). Source metadata agree and metadata tests pass; isolated agent-native review/captures are complete; PR #100 merged as `8f214c3`. A namespace-isolated temporary review build was created, and a separate clean alpha.21 ZIP is now locally prepared; neither authorizes delivery. The real alpha.20 package retains its exact source/hash.

**Previous integrated revision:** alpha.20/build 20 identifies the [M5 beta/stable producer adaptation](M5_BETA_STABLE_PACKAGING.md), merged in [PR #98](https://github.com/olelbis/foldmark/pull/98) as `c6cd8ea`. Metadata tests pass. A clean alpha.20 evaluation ZIP from `ec876c1` is now [locally prepared and verified](PRIVATE_PACKAGING.md#clean-alpha20-local-preparation), including strict ad-hoc integrity/plist and isolated extracted smoke. No delivery or Developer ID is implied; earlier artifact/source identities remain unchanged.

**Previous integrated revision:** alpha.19/build 19 for the [wrapped-image Save As safety correction](M3_DOCUMENT_SAFETY_REVIEW.md#27-november-follow-up-wrapped-image-save-as), merged in [PR #96](https://github.com/olelbis/foldmark/pull/96) as `5ca6573`. Go/frontend/plist metadata agree. A clean alpha.19 ZIP from `67f9639` is now [locally prepared and verified](PRIVATE_PACKAGING.md#clean-alpha19-local-preparation), without delivery or publication. The previous app captures/measurements keep their actual identities.

**Previous integrated revision:** alpha.18/build 18, merged in [PR #93](https://github.com/olelbis/foldmark/pull/93) as `75c00c5`, numbers the substantial [local record/create/verify workflow](PRIVATE_PACKAGING.md); there is no new delivered app or changed editor behavior. Existing app coverage measurements/captures retain alpha.17 identity. The separate clean alpha.18/build-18 local package now records source `756a337`, correct extracted plist and native smoke; [exact artifact and limits](PRIVATE_PACKAGING.md#clean-alpha18-local-preparation). No delivery is implied.

**Previous integrated build:** alpha.17/build 17 presents the host build identifier and the same co-creator credits in the [interactive About](M4_APP_MENUS.md). Native capture `237d94ed84eb-dirty` records the actual review identity. Older version/adoption evidence below is historical.

Merged [PR #65](https://github.com/olelbis/foldmark/pull/65) adopted `v0.1.0-alpha.1`, build `1`. PR #64 advanced to alpha.2/build 2, PR #66 to alpha.3/build 3, PR #67 to alpha.4/build 4, and merged [PR #68](https://github.com/olelbis/foldmark/pull/68) to **`v0.1.0-alpha.5`, build `5`**. This is an internal development iteration, not a published release or completed M3 gate. No application tag exists. The [versioning policy](RELEASES.md#internal-development-versions) increments the prerelease and numeric build counter for each significant approved change, while ordinary commits/rebuilds retain their SHA identity.

Merged [PR #70](https://github.com/olelbis/foldmark/pull/70) advances Visual escaped punctuation to **`v0.1.0-alpha.6`, build `6`**. Older alpha.5 evidence below remains historical.

Merged [PR #72](https://github.com/olelbis/foldmark/pull/72) advances to **`v0.1.0-alpha.8`, build `8`**. PR #71 supplied alpha.7/build 7; the alpha.6 description above remains historical.

`internal/desktop/version.go` declares `Version` and `BuildNumber`: main is `v0.1.0-beta.2` / build `25`, while the latest clean prepared ZIP is GPL beta.2/build25. About and generated-from export footers derive their labels from those Go constants and the actual revision. `make desktop` injects a short Git revision and appends `-dirty` when tracked or untracked checkout files differ. Tags do not alter these labels. Earlier alpha.8 observations above are historical.

`wails.json` retains numeric product version `0.1.0` for `CFBundleShortVersionString`; the current `build/darwin/Info.plist` supplies `CFBundleVersion` `25`, matching Go build `25` and frontend package `0.1.0-beta.2`. The metadata test verifies this agreement and a positive build counter. This does not relabel the actual alpha.20 ZIP or establish downloaded/owner acceptance. Keep the numeric counter increasing when the product version changes.

Before distributing a numbered build, use its clean recorded commit, validate About/export/plist and retain its checksum. A changed distributed build needs a new number and checksum. Creating a tag, release asset or public site remains a separate owner-approved action. Existing dated screenshots keep their actual older labels; they are not evidence of the new adoption build.

## Merged alpha.3 BOM correction

The [BOM export correction](M3_BOM_EXPORT.md) advanced its merged source to `v0.1.0-alpha.3`, build `3`. Product version stayed `0.1.0`; Go/frontend prerelease and Go/plist counter agreed. Metadata tests, packaged smoke/signature, actual plist, native About and export provenance passed for review build `928e8b0-bom1-dirty`. Earlier alpha.2/alpha.1 records below retain their actual labels.

![Native alpha.3 About version/build](screenshots/internal-alpha3-about-2026-11-16.jpg)

*macOS 26.7.1, 16 November 2026; uncommitted review build `928e8b0-bom1-dirty`, not a release.*

## PR #64 alpha.2 integration

PR #64 merged as `e1609c1` with final head `09a8737`, assigning the email correction `v0.1.0-alpha.2`, build `2`, with product version `0.1.0`. Metadata tests, full Go/frontend validation and packaged smoke/signature checks pass. The actual packaged plist matches; native About and real HTML export include alpha.2/build 2/source `ddf1d82-alpha2-dirty`. [Email correction and integrated results](M3_EMAIL_AUTOLINKS.md).

![Native alpha.2 About version and build counter](screenshots/internal-alpha2-about-2026-11-16.jpg)

*Captured on macOS 26.7.1, 16 November 2026, build `ddf1d82-alpha2-dirty`; this review capture does not claim publication. The earlier alpha.1 capture below remains historical PR #65 evidence.*

Historical PR #64 CI: [Editor](https://github.com/olelbis/foldmark/actions/runs/43917045970) confirms 447 frontend tests, 151 Chromium checks, 97.83% lines and 88.45% branches; [desktop](https://github.com/olelbis/foldmark/actions/runs/43917046074) confirms 85.3% overall and 90.3% critical Go statements (1,033/1,144). Both checks passed before that merge. The historical CI evidence remains as recorded; current README badges identify the separately labeled local alpha.17 app measurements.

## Historical adoption evidence (PR #65)

PR #65 merged as `0b9884e` with final head `0a658d4`, based on main `b881528`. PR #64 was a separate open correction and was not included in those application tests; its integrated evidence is recorded in the [email guide](M3_EMAIL_AUTOLINKS.md). No code license or dependency changes. Checks on 16 November 2026:

- Production-tag Go race suite and vet pass; overall statements **85.3% (1,052/1,233)** and critical statements **90.3% (1,033/1,144)**. Root/tools module integrity passes. Metadata checks read the actual plist template and reject an invalid/misaligned build counter; provenance assertions include product version, build and revision.
- Frontend: **439 passed**, one existing diagnostic skipped; **97.79% lines**, 94.15% statements, 88.28% branches. Strict TypeScript/Vite build and locked audit pass. This is the main-based versioning branch, not the 447-test email-fix branch. Local Node 24.22.1 differs from pinned 24.19.0; engine and existing bundle-size warnings remain. pnpm 11.25.0 and Go 1.27.4 match.
- Application and Wails CLI scans report no reachable vulnerabilities; the required CLI module retains its previously triaged module-only advisory.
- `make desktop-smoke BUILD_REVISION=b881528-version1` and strict signature verification pass. Packaged plist reads `CFBundleShortVersionString=0.1.0` and `CFBundleVersion=1`. Native About shows `v0.1.0-alpha.1`, `Build 1 (b881528-version1-dirty)` and both credits. Native Export HTML writes the same product/build/revision in its generated-from footer; the disposable Markdown remains unchanged. No new owner interaction acceptance or full browser-suite rerun is claimed; no editor runtime/control changed.

![Native About with the internal version and numeric build counter](screenshots/internal-versioning-about-2026-11-16.jpg)

*Real native capture on macOS 26.7.1, 16 November 2026, review build `b881528-version1-dirty`. This is an uncommitted development build, not a tagged/published release.*

Documentation/site checks pass: 10 site-tool tests, allowlisted staging/reference validation, localhost HTTP smoke, 167 local Markdown targets and whitespace checks. The native capture is verified JPEG. The adoption CI evidence for PR #65 remains: [Editor](https://github.com/olelbis/foldmark/actions/runs/43914116478) confirms 439 frontend tests, 151 Chromium checks, 97.79% lines and 88.28% branches; the [desktop artifact](https://github.com/olelbis/foldmark/actions/runs/43914116294) measures 85.3% overall and 90.3% critical Go statements (1,033/1,144). The owner authorized implementation commit/push, PR creation and duckbreast review request on 16 November 2026 under CONTRIBUTING. All three final CI checks passed before the owner merged. No tag, release or public deployment was created.

## Historical M2 validation

On macOS 26.7.1 arm64, `go test -race -tags 'desktop production' -coverprofile=go-desktop-coverage.out ./...` passed with 86.4% overall Go statement coverage and 95.8% in `internal/desktop`. `go vet -tags 'desktop production' ./...` and both Go module verifications passed. The frontend passed 100 tests, strict TypeScript and production build; nine site tests and the staged-site HTTP smoke passed. `make desktop` produced the signed `arm64` app, `codesign --verify --deep --strict` passed and its native `-smoke` run passed. The real About dialog showed `v0.0.2-alpha.1`, a `-dirty` build identifier and both co-creators; the dated capture is in the README. CI and another-Mac candidate testing remain separate gates.
