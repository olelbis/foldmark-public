# Foldmark v0.1.0-beta.2 / build25 — experimental beta

**Ready for publication review — not published.** The owner approved beta.2 as an experimental beta on 7 December 2026, with the checks below explicitly open. Destination: [release](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.2). The repository is currently private and the tag/downloads do not exist yet; these are the exact intended launch URLs. Publication still requires separate owner approval. Binary/source identity remains clean `f86ce951f5242c1f84a746357cb49710655e6e50`.

## Write naturally. Keep Markdown.

Foldmark is a local visual Markdown editor for Apple Silicon Macs. Write in Visual mode, switch to Markdown for the source, and keep ordinary local files. Core editing works offline without an account.

This beta brings together Visual editing, local Markdown open/save, external-edit conflict choices, crash-draft recovery, images and existing-cell table editing, Find/Replace, templates/snippets, formatted copying, and HTML/A4 PDF export. It includes the earlier File/Export mouse activation and visible code-selection corrections. Beta.2 uses **GPL-3.0-only code** with separate Foldmark/logo/Kori brand terms and preserved upstream licences; no NDA or expiry applies to GPL-covered software.

## Platform and installation

- Reference platform: **Apple Silicon, macOS 26.7.3**. Intel and older macOS versions are not certified by this release.
- This is an **experimental beta requiring local signing of your own copy**. It has no Developer ID publisher identity or Apple notarization. Local signing does not make the download trusted or guarantee Gatekeeper opening.
- Verify the original ZIP checksum first, keep the original archive/manifest, then follow [recipient-local signing and installation](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.2/PUBLIC_BETA_INSTALLATION.md). No paid Apple account/certificate is required for ad-hoc `codesign --sign -`.
- Save/quit and back up your documents/assets and whole user state before replacing only the app. Keep the previous app. One recovery draft is not document version history; arbitrary downgrades are not certified. Use the included UPDATE-RECOVERY.txt.

## Verified local asset identities

| Asset | Final identity |
| --- | --- |
| Foldmark-0.1.0-beta.2-build25-arm64.zip | 99,177,592 bytes; SHA-256 `65e17d71914a96979d5fc1283613a48630cf87f48ed2d74d36665d476f55f774` |
| Matching .zip.sha256 | Verified external checksum; run shasum -a256 -c against this exact ZIP |
| SOURCE-CODE.zip and SOURCE-RECORD.json | Source ZIP 91,585,032 bytes; SHA-256 `41768348a1c79df84ca42dded0d794f82408813c2dffed1b5aa01d9494113964`; receipt source `f86ce951f5242c1f84a746357cb49710655e6e50`; also inside app ZIP;36 source/notice groups |
| Installation guide | PUBLIC_BETA_INSTALLATION.md from the same selected source |
| Source commit / tag | `f86ce951f5242c1f84a746357cb49710655e6e50`, single root commit; proposed tag v0.1.0-beta.2, not created |

The automatically generated GitHub source archives do not replace the complete corresponding-source companion. Preserve the GPL and third-party notices when redistributing. Name/logo/Kori identity follow the separate brand terms; forks must not imply official project origin.

## Experimental status and checks still open

This beta is offered for evaluation, not as a stable release. The owner explicitly approved leaving these checks open for beta.2; none is reported as passed:

- Opening the actual downloaded package on a second Apple Silicon Mac, including quarantine/Gatekeeper prompts, local signing, edit/save/reopen, conflicts and recovery.
- Owner normal-use acceptance of this exact candidate, beyond the recorded isolated checks and earlier accepted builds.
- Co-creator review of Markdown-marker reveal near the cursor and the bounded syntax behavior.

Use disposable files first and retain backups. Report actual version/build/source and macOS results in GitHub Issues. The stable release still requires its own real-use, compatibility, accessibility-scope and final performance decisions; this experimental exception does not waive data-loss fixes, GPL obligations or security/reporting controls.

## Known limits and feedback

Use Markdown mode for adding/removing table rows/columns; the Visual cell form edits existing supported one-line cells and column alignment. Keep relative image assets with their Markdown document. Recovery is one unencrypted snapshot and can miss the latest keystrokes; save normal documents and keep backups. Formatted paste was checked in Outlook/Teams; SharePoint is outside scope. VoiceOver, formal contrast/text-scaling review, arbitrary syntax combinations/platforms and the final stable performance benchmark remain open. No stable-readiness claim.

This exact candidate passed record/create/verify, byte-identical repeated records/ZIPs, independent extraction/strict signature, included-source reconstruction and packaged/reconstructed native smoke under temporary HOME/Foundation/TMPDIR and a real-home-denying sandbox. Exact-binary govulncheck: No vulnerabilities found. Recipient-local signing also passed; resulting app bytes matched the already-smoked extracted app. No bit-identical recompilation or all-upstream TS/grammar regeneration is claimed. The open checks listed above are explicitly deferred for this experimental beta; no result is inferred.

Questions and bug reports: [GitHub Issues](https://github.com/olelbis/foldmark-public/issues). Include actual version/build/source, macOS version, precise steps and disposable content. For vulnerabilities use [Security → Report a vulnerability](https://github.com/olelbis/foldmark-public/security/advisories/new), enabled and verified before downloads; no public exploit details. No personal email, phone or messaging/contact form is offered. [Source repository](https://github.com/olelbis/foldmark-public) · [website](https://olelbis.github.io/foldmark-public/). No private development tracker is offered as public support. These destinations become public only in the separately authorized launch.

## Downloads

- [Foldmark-0.1.0-beta.2-build25-arm64.zip](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.2/Foldmark-0.1.0-beta.2-build25-arm64.zip)
- [Foldmark-0.1.0-beta.2-build25-arm64.zip.sha256](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.2/Foldmark-0.1.0-beta.2-build25-arm64.zip.sha256)
- [SOURCE-CODE.zip](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.2/SOURCE-CODE.zip)
- [SOURCE-CODE.zip.sha256](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.2/SOURCE-CODE.zip.sha256)
- [SOURCE-RECORD.json](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.2/SOURCE-RECORD.json)
- [PUBLIC_BETA_INSTALLATION.md](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.2/PUBLIC_BETA_INSTALLATION.md)
