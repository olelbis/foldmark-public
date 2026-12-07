# M5 beta/stable private packaging

**GPL migration integrated in [PR #107](https://github.com/olelbis/foldmark/pull/107) on 7 December 2026 (`c5ff207`), beta.2/build25:** [current policy](../LICENSING.md) and [source/package requirements](GPL_DISTRIBUTION.md) supersede proprietary/NDA/stable-use restrictions for new builds. Historical artifact identities and results below remain unchanged. The latest local package is now [GPL beta.2/build25 from clean `f6d1be5`](M5_BETA2_CANDIDATE.md), with corresponding source, successful source reconstruction and isolated extracted smoke. The owner’s .md app was replaced with that verified app while preserving its profile. No public repository, delivery, release or deployment is claimed.

**30 November 2026 — alpha.20/build-20 implementation merged in [PR #98](https://github.com/olelbis/foldmark/pull/98) as `c6cd8ea`; operational acceptance remains pending.** This extends the existing producer; it does not select a beta/stable candidate, sign software, grant stable-use rights, acquire credentials, contact the notary service or authorize handoff/publication. The latest clean prepared ZIP is now [GPL beta.2/build25 ad-hoc evaluation from `f6d1be5`](M5_BETA2_CANDIDATE.md), exercising the explicit beta policy on actual bytes. Earlier alpha.19 bytes remain immutable; this later preparation does not certify any Developer ID path.

## Explicit version, signing and use contracts

| Selected source version | Signing policy | Use contract | Boundary |
| --- | --- | --- | --- |
| `vX.Y.Z-alpha.N` | `adhoc-evaluation` | `evaluation` | Existing alpha policy; Developer ID or a ticket is refused |
| `vX.Y.Z-beta.N` | `adhoc-evaluation` | `evaluation` | Explicit new receipt; no inferred Apple trust |
| `vX.Y.Z-beta.N` | `developer-id` plus externally expected Team ID | `evaluation` | Requires actual valid signed/stapled app; retains evaluation terms/NDA |
| `vX.Y.Z` | `developer-id` plus externally expected Team ID | `stable` | Requires separate canonical owner-approved stable terms and agreement inputs; none are granted here |

Only nonnegative canonical numeric product components and positive alpha/beta counters/build numbers are accepted. Leading-zero variants, rc labels and build metadata are outside this contract. The selected source, binary, plist, legal material and agreement must still agree. Naming a stable version does not change the supported platform or satisfy its release gates.

`record` and `create` accept `--signing-policy adhoc-evaluation|developer-id`, `--expected-team-id TEAM_ID` and `--package-purpose evaluation|stable`. The defaults retain ad-hoc evaluation, so a stable or Developer ID receipt cannot silently pass the old command. Repeat the approved policy on create; it must exactly match the reviewed receipt. `--review` changes only provenance/output labeling, never version, signer, ticket or legal requirements.

New receipts explicitly record a `distribution` object. Their archives use schema 2, validating policy/purpose/signature labels, exact policy-specific files, complete manifest hashes, canonical recovery guidance and exact generated recipient instructions. This prevents replacing Developer ID instructions with the alpha exception while updating hashes. Legacy receipts/archives without a distribution object remain **alpha-only schema 1**; existing archives are not rewritten. Retained schema-1 archives still have structural/hash/source/legal verification, not a newly claimed native signature assessment on every old archive.

## Developer ID inspection without network access

The caller supplies the expected public Team ID independently of the manifest; verify refuses to trust a self-declared Team ID. Native inspection is macOS-only and requires the existing thin arm64/private trimpath metadata. It verifies:

- Strict code integrity plus an Apple-anchored Developer ID Application certificate requirement and the expected certificate OU/Team ID; a matching printed authority name alone is insufficient.
- Hardened-runtime flag, secure timestamp and absence of an enabled debug `get-task-allow` entitlement. Other runtime exceptions still require candidate-specific review; this is not a minimal-entitlements certification.
- A nonempty regular-file ticket at `Contents/CodeResources`, separate from `Contents/_CodeSignature/CodeResources`, followed by local `stapler validate`. The ticket is part of the closed allowlist/receipt/manifest and travels byte-for-byte in the ZIP.

Signature/ticket inspections run through `sandbox-exec` with network denied. The program has no sign/staple/submit/keychain/credential action. If the local environment cannot validate without network, it fails rather than enabling an online fallback. This bounded inspection is not an online revocation/Gatekeeper assessment, accepted-notary-log review, first-launch/offline guarantee or clean-machine acceptance.

For schema-2 Developer ID ZIPs, `verify --sha256 EXPECTED_ZIP_SHA256 --expected-team-id TEAM_ID` first validates all archive paths/modes/hashes/contracts, then reconstructs only allowed regular app files in a private temporary directory and invokes the same native checks on those extracted bytes. No app is launched, no original app/ZIP is altered and temporary extraction is removed. Create also self-verifies that final ZIP before promotion. Missing/altered tickets and native validation failures are not accepted merely because manifest hashes match.

Apple's source identifies the application ticket as `Contents/CodeResources`: [Apple Security implementation](https://github.com/apple-oss-distributions/Security/blob/main/OSX/libsecurity_codesigning/lib/notarization.cpp). Runtime/timestamp/debug-entitlement requirements follow [Apple notarization guidance](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution/), checked 30 November 2026. Actual signed candidate acceptance remains required even though that representation is now explicitly supported.

## Stable legal inputs are a deliberate gate

**Historical proprietary schema 2 only.** New GPL schema 3 retains signing gates but replaces these agreements with complete corresponding source and GPL/brand/upstream notices. No bespoke stable-use grant or NDA is required for GPL-covered software.

Evaluation keeps the existing eight materials and four in-app legal texts. Stable replaces only the evaluation-specific inputs:

| Evaluation input | Required stable replacement |
| --- | --- |
| `TERMINI-TEST-PRIVATO.txt` | `TERMINI-USO-PRIVATO.txt`, identical to `docs/PRIVATE_STABLE_TERMS.md` at the selected source commit and matching the in-app copy |
| `NDA-TEST-PRIVATO-editabile.txt` | `ACCORDO-USO-PRIVATO-editabile.txt`, identifying exact version/build/full source |
| `NDA-TEST-PRIVATO-da-compilare.pdf` | `ACCORDO-USO-PRIVATO-da-compilare.pdf`, externally reviewed reference PDF |

**The canonical stable-terms source does not exist yet.** No rights, legal clauses, parties or signatures are created by this implementation. A real stable record must fail until the owner approves applicable stable terms, includes the canonical file in the selected clean source and supplies matching reviewed agreements. Do not rename the 90-day evaluation terms as stable terms or infer an indefinite grant. Source/license/brand/notices, recipient authorization, PDF/text semantic review and actual signed agreements remain separate human responsibilities. Mixing both contracts' files is rejected.

Separate templates describe Developer ID beta evaluation and stable private use. They retain app-only replacement/backups/recovery, expected identity and stop/report behavior for unexpected security warnings. They do not tell users to apply the alpha opening exception on the trusted route. Legacy alpha templates and canonical update/recovery guide remain unchanged, preserving original alpha.16↔17 transition evidence only.

## Local evidence and remaining acceptance

Thirty-eight previous tests plus one instructions-substitution regression give **39 passing Python tests**: 29 packaging tests (19 existing + 10 targeted additions) and 10 existing site tests. Synthetic fixtures exercise beta/stable policy/CLI, source-bound stable terms, exact file contracts, Team ID mismatch, runtime/timestamp/debug refusal, missing or invalid ticket, reconstructed bytes, instruction substitution and inspection-time input drift. Mocked native responses are refusal/control-flow evidence, not a successful Developer ID/notarization test. Standard-library trace covers **362/363 executable tool lines (99.72%)**; only direct module entry is not traversed by unit tests. No application coverage is inferred.

The immediate branch-opening dependency audit passes with no known vulnerabilities. Native-tag `TestVersionMetadata` passes for alpha.20/build 20 with the documented 26.7.1 CGo flags; Go/frontend/plist metadata agree. No dependency graph changed; Python uses only the standard library and existing macOS tools. The existing Node 24.22.3 versus pin 24.19.0 warning remains recorded. No full application/browser suite or performance campaign is justified by this tool/metadata scope.

Two local REVIEW ZIPs from the retained actual alpha.19 app/materials are byte-identical. Full verifier and independent `ditto` extraction/strict signature checks pass without signing or launching it. The original exact executable's isolated native smoke remains reused evidence. Original alpha.16/17/18/19 ZIPs stay unchanged. The harmless `/usr/bin/true` command also passes through the real network-denied inspection wrapper. Actual source/tree/REVIEW identity is recorded in the work log; these are not new handoff packages.

A future approved Developer ID candidate must still prove actual certificate/Team ID, accepted notary-log/ticket behavior, ticket preservation/signature on the final downloaded artifact, normal supported-Mac opening, state transitions and applicable stable gates under the [installation definition](M5_PRIVATE_INSTALLATION.md). There is no real signed candidate in this task and no claim that simulated success closes those gates. Real-use/co-creator/second-Mac feedback continues independently; formal performance benchmarking remains last on the stable candidate.

Actions remains disabled through 7 December 2026 inclusive, with no automatic re-enable afterward. The producer implementation performed no workflow, signature, Apple submission, delivery, public site/source/release/package publication or paid operation. The later local alpha.20 evaluation preparation above uses ordinary ad-hoc signing only; no Developer ID path or delivery is certified. Commit, push and PR require owner approval.
