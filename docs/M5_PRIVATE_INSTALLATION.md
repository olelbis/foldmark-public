# M5 — Stable installation and signing path

## Public GPL stable path

The first stable public package is a standalone Apple Silicon ZIP from an approved clean source revision. The intended download is a GitHub Release on [foldmark-public](https://github.com/olelbis/foldmark-public/releases). Keep the app ZIP and checksum, complete matching GPL source ZIP, source checksum and source record together. Include the canonical GPL, brand and upstream notices, build instructions and the [update and recovery guide](private-package/UPDATE-RECOVERY.txt). The proprietary private-use agreement belongs to the historical package described below.

For the approved stable candidate, install all final resources before Developer ID Application signing, notarization and ticket stapling. The owner selects the expected publisher Team ID independently of the ZIP and explicitly authorizes key use, the Apple submission and eventual publication. Keep the bundle identifier and app-only update path. The packaged `INSTALLATION.txt` identifies the selected build, checksum filename and Developer ID policy. Public feedback uses [GitHub Issues](https://github.com/olelbis/foldmark-public/issues); report security issues through [private vulnerability reporting](https://github.com/olelbis/foldmark-public/security/advisories/new).

1. From the clean selected source, run the existing `record` then `create` commands in [the packaging instructions](GPL_DISTRIBUTION.md#packaging-commands-and-boundaries) with `--signing-policy developer-id --package-purpose stable --expected-team-id` and the independently supplied Team ID. Record the final signed and stapled app and the matching source materials. Use separate input and output directories.
2. Run `verify` with the ZIP SHA-256 from the independent release record and the same expected Team ID. The packager revalidates the material and source hashes and checks the signature and ticket on the reconstructed app bytes without network access.
3. On the downloaded final candidate, record normal opening on a clean supported Apple Silicon Mac with macOS 26.7.3, the actual trust result and About identity. Use disposable files to verify editing, saving, reopening, recovery and an app-only update with independent backups. Run the final stable performance check only on the chosen packaged candidate.

For an existing installation, save and quit Foldmark, back up documents/assets and user state, then replace only the app. Keep the previous identified app and use the included recovery guide before attempting rollback. A downgrade needs evidence for the affected pair and its user state.

### Local dry run

Reused the packager's disposable GPL source fixture and existing Developer ID checks. The combined schema 3 stable fixture ran through `record`, `create --review` and `verify` with synthetic signature/ticket inputs. Two REVIEW ZIPs were byte-identical. The external SHA-256, GPL source companion/receipt and recovery guide matched, and the archive excluded proprietary agreement materials. The actual packager rejected a stable request with the ad-hoc policy, a missing ticket at recording and a conflicting Team ID at create/verify. The existing native-policy tests simulate inspection responses, including an unexpected Team ID and a rejected ticket.

This rehearsal reproduced a stable GPL report that asked users for a private delivery channel. The GPL stable package now emits a public-release report with GitHub feedback and private security-reporting links. Actual Developer ID identity, notarization/ticket validation, Gatekeeper opening and the signer/state transition still require the final signed candidate. No signing, Apple submission, distribution or deployment was performed during the rehearsal.

## Historical private installation proposal

**Public beta.2 preparation,7 December 2026:** [privacy/repository/Pages plan](PUBLIC_BETA_PUBLICATION.md), [recipient-local signing](PUBLIC_BETA_INSTALLATION.md) and [release draft](releases/beta2-release-draft.md). The owner selected local signing for beta users and GitHub-only contacts; no Developer ID purchase or Apple submission. Existing archives are unchanged; a fresh clean public-source identity/package and separate publication approval remain required. Stable signing/acceptance gates remain unchanged.

**GPL migration integrated in PR #107 (private archive) on 7 December 2026 (`c5ff207`), beta.2/build25:** [current policy](../LICENSING.md) and [source/package requirements](GPL_DISTRIBUTION.md) supersede proprietary/NDA/stable-use restrictions for new builds. Historical artifact identities and results below remain unchanged. The latest local package is now [GPL beta.2/build25 from clean `f6d1be5`](M5_BETA2_CANDIDATE.md), with corresponding source, successful source reconstruction and isolated extracted smoke. The owner’s .md app was replaced with that verified app while preserving its profile. No public repository, delivery, release or deployment is claimed.

**27 November 2026 — definition merged in PR #95 (private archive); no operational activation or final-artifact acceptance.** Define how the first private stable candidate should be installed and updated. This follows the existing stable Developer ID/notarization gate; it does not approve spending, credentials, Apple submissions, recipient delivery or publication. This documentation-only definition leaves alpha.18/build 18 and all existing artifacts unchanged.

Current artifact update: clean GPL beta.2/build25 from `f6d1be5` is [prepared and verified locally](M5_BETA2_CANDIDATE.md) using the ad-hoc evaluation/schema-3 route, with the corresponding-source companion and source reconstruction. Earlier alpha references retain their historical snapshots; no Developer ID/stable or downloaded second-Mac gate is closed by this local candidate.

## Proposed route and present boundary

Use a **standalone arm64 `Foldmark.app` in an identified ZIP**, supplied only through an owner-authorized private channel to named recipients. Default destination: `~/Applications/Foldmark.app`. Keep bundle identifier `io.github.olelbis.foldmark`, the normal non-App-Sandbox file workflow and manual app-only replacement. No installer, privileged helper, public host, Store/Homebrew channel, update feed or automatic installation is introduced. Those are scope choices for this proposal, not new implemented features.

For the ordinary stable opening path, retain the existing policy target: **Developer ID Application signing and Apple notarization, with the ticket attached to the app before the final ZIP is made**. Developer ID supports direct distribution outside the Mac App Store; it does not require making this repository public. [Apple Developer ID](https://developer.apple.com/developer-id/).

| Route | Present status | What it establishes / does not establish |
| --- | --- | --- |
| Private alpha, local ad-hoc signature | Implemented and locally verified on the exact alpha.18 artifact; downloaded second-Mac acceptance remains issue #12. | Integrity/source/material checks and recorded local opening/smoke evidence. No Apple-verified publisher or notarization. Current evaluation continues without an Apple enrollment purchase. |
| Proposed private stable ZIP, Developer ID + notarization | Local producer policy implemented in alpha.20; actual signing path is not funded, executed or accepted. | Intended ordinary Gatekeeper opening with a recorded publisher identity and notarization evidence. Requires the separate owner prerequisites and final-artifact acceptance below. |
| Ad-hoc-only private stable exception | Not selected by this proposal. | The owner could separately reconsider installation friction/scope, but that would need an explicit amendment to the existing signed/notarized stable gate. A zero-spend instruction alone does not waive that gate. |

The existing alpha.18 package remains exactly the [clean local artifact already recorded](PRIVATE_PACKAGING.md#clean-alpha18-local-preparation). Its ad-hoc signature and source `756a337` are not retroactively converted into a stable signature or a newly certified update/downgrade pair.

## Owner prerequisites before implementation or external activity

The owner selects the official publishing identity, expected Team ID and the project delivery channel. New GPL builds require matching complete corresponding source and GPL/brand/upstream notices, not a90-day contract or bespoke stable-use agreement. See [current requirements](GPL_DISTRIBUTION.md); older agreements below describe historical artifacts only. Repository visibility/publication still require separate instruction.

Developer ID certificates require eligible Apple program membership. Apple currently lists its Developer Program at **99 USD per membership year or local currency where available**, checked 27 November 2026. This is a reference, not an approved budget; existing owner-authorized membership might satisfy that prerequisite. No account or Keychain was inspected, and no membership, certificate or payment was created. Recheck eligibility/local terms before any later enrollment. [Developer ID eligibility](https://developer.apple.com/help/glossary/developer-id-certificate/), [membership details](https://developer.apple.com/programs/whats-included/).

The owner must separately authorize signing-key access and any submission of any app to Apple. Apple's notarization process uploads software for automated processing and exposes verification tickets; it is not App Review. Private recipient delivery remains a separate action. Do not assume that private distribution means there is no external processor. Submit only the required application container after that approval, not source, personal data or recipient NDA/signature materials. [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution/).

Maintain keys/credentials in an owner-controlled secure store, outside repository, packages, reports and shell history. Record the public expected Team ID/certificate identity in release evidence without copying secrets. Do not introduce broad signing/runtime permissions just to make an unverified candidate launch. No identity has been selected or authorized by this definition.

## Required engineering before the proposed stable path can work

The [alpha.20 producer adaptation](M5_BETA_STABLE_PACKAGING.md), merged in PR #98 (private archive), implements explicit version/use/signature policies, independently expected Team ID and regular-file ticket preservation with native inspection of reconstructed ZIP bytes. Legacy alpha remains ad-hoc-only. It does not implement signing, stapling, notary submission or operational release acceptance.

Stable requires canonical owner-approved stable terms at the selected source and corresponding private-use agreements; those terms do not exist yet, so the stable gate remains closed. Developer ID/ticket success in synthetic tests is not acceptance of an actual signed candidate. The sequence below remains the future owner-authorized process; no permission to execute it is added by local producer code.

The intended producer sequence is:

1. Select a clean approved candidate/source and version/build; prepare reviewed legal/notices material. Keep existing packages immutable and label a new changed artifact under the version policy.
2. Put final app resources in place before signing. Use the owner-authorized Developer ID Application identity, hardened runtime, secure timestamp and only demonstrated necessary entitlements; no debugging allowance in the distribution build. This is a future configuration to validate with Wails, not a claim that alpha.18 already has it. [Apple requirements](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution/).
3. After separate upload authorization, submit the application container through the supported Apple flow, retain the request identifier/status and review its log. Attach the resulting ticket to the app, then create the final ZIP; a ZIP itself cannot be stapled. Keep the complete reference agreements outside the submission container. [Apple custom workflow](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow).
4. With the future signing-aware producer, record the final signed/stapled app and materials, create the ZIP/manifest/external SHA-256, and independently extract it. Verify expected identity, code integrity, ticket and macOS policy assessment on that extracted artifact. An accepted submission alone is insufficient project acceptance.
5. Complete the single final-artifact installation/update exercise below and the remaining release gates. Only the owner may authorize a specific private handoff. The final formal performance review remains on the selected stable candidate, after other preparation.

No upload/signing commands with real credentials are provided or executed in this definition. No installer or additional paid service is needed merely to agree this route.

## Recipient installation and update journey

These are the **proposed stable instructions**, to be finalized against the actual candidate; they do not describe an already shipped notarized app.

1. Receive the exact ZIP and checksum through the approved private channel. Check version/build/source identity against the owner's reference, not just a recomputed hash of an unknown download.
2. Save pending work with its producing version, including recovering an existing draft into a new `.md` when possible. Quit all Foldmark copies; the single-instance lock can otherwise activate an older running app. Back up documents/assets and user state using the [existing recovery guide](private-package/UPDATE-RECOVERY.txt).
3. Extract into a separate folder. Keep the previous identified app and backups. Place only `Foldmark.app` in the user's Applications folder; do not run an app cleaner, delete Library folders, move document assets or overwrite newer document files as installation steps. No elevated installation helper is proposed.
4. Open the installed copy and follow the normal macOS confirmation. Confirm the identified build in About. For the proposed stable route, an unidentified-developer/unverified-notarization warning fails the opening criterion: stop and report the exact message rather than following the alpha exception route.
5. Open/edit/save/reopen a disposable copy first and check the actual document/assets. Then use normal workflows. Existing user state is expected to remain at the same paths, but signer/version transitions still need candidate-based evidence; a matching bundle identifier alone is not acceptance.
6. For later updates, repeat the save/backup/quit/app-only replacement procedure with the newly identified artifact. For rollback, use a verified pair or recover/save to fresh Markdown with the producing version first; never promise compatibility from version order. Removing the app alone is distinct from deleting documents or recovery/preferences; intentional user-data deletion requires a separate user action.

The **current ad-hoc alpha** can still require Apple's per-app Privacy & Security opening exception where macOS offers it, after provenance verification. Apple describes that limited option for trusted unnotarized/unidentified apps; it is not a universal opening guarantee. Do not turn off Gatekeeper, remove quarantine, or override malware/damage/managed-device restrictions as part of Foldmark instructions. The proposed stable acceptance above does not depend on that exception. [Apple safe-opening guidance](https://support.apple.com/en-us/102445).

## One final-artifact acceptance record

Reuse the existing document/recovery/keyboard/syntax evidence. The table below is one integration record for the actual final signing path, not another general test campaign or a requirement to revisit every documented syntax limit. Local extraction and disposable HOME runs already recorded for alpha.18 do not substitute for a downloaded candidate's first opening on another Mac.

| Acceptance area | Evidence required on the selected candidate | Present state |
| --- | --- | --- |
| Exact artifact and trust | Final version/build/source, ZIP/executable hashes, expected Team ID/signature/runtime settings, accepted notary log, valid attached ticket and extracted integrity/policy assessment | Alpha.18/19 have ad-hoc evidence only; local producer implemented, actual signed-candidate acceptance pending |
| Normal installation/opening | Actual owner-authorized download on a clean supported Apple Silicon Mac/macOS 26.7.3; no developer tools/local build substitute or security exception; record actual prompts/About identity | Not performed for the proposed path; issue #12 remains the alpha handoff check |
| Core safe workflow | Disposable Markdown plus local assets: open/edit, Undo/Redo, save/reopen, cancellation/conflict and recovery results scoped to final candidate; reuse prior checks where justified | Prior feature evidence retained; final signing-path acceptance pending |
| Update and state | A named prior→candidate transition with disposable document/settings/recent/draft state, app fully quit between versions, independent backups and exact expected file contents | Original 16↔17 check remains bounded; no 18→stable or reverse claim |
| Offline work and packaging | Ticket survives ZIP extraction; reopen/edit/save offline after installation. Record first-opening offline behavior separately before making any such promise | No new result or network assumption |
| Owner release decision | Applicable private terms/recipient authorization and review of real-use, co-creator/second-Mac findings and final stable gates, with formal performance sign-off last | Open; definition/merge alone cannot approve handoff |

A normal macOS account on the development machine, a locally rebuilt app or manually stripped quarantine is not the required clean-machine/download evidence. If the OS or managed environment blocks the declared workflow, record it and agree scope with the owner; do not invent a bypass or turn an untested environment into a mandatory new platform campaign.

## Evidence, cost and execution boundaries

Read-only checks for this definition confirm the existing alpha.18 app reports ad-hoc signing and no Team ID, consistent with the packager guard. No account/Keychain query, enrollment, certificate creation, signing change, notary request, Apple binary upload, package regeneration, real-user install, data operation, handoff or publication was performed. This branch changes documentation only; existing app versions, package bytes, coverage badges and native captures keep their actual identities.

The technical path is ready for owner review. Operational authorization and final acceptance remain pending. Do not mark the existing stable signed/notarized or clean-machine gates complete merely because this proposal is merged. A request for a stable zero-Apple-fee exception would require an explicit scope decision; until then the current ad-hoc route continues as private evaluation only.

Actions remains disabled through 7 December 2026 inclusive, and must not be automatically re-enabled afterward without a verified hard zero-overage limit or a new owner instruction. No cost, public site/source/release/package publication, Store/Homebrew rollout or automatic update is authorized.
