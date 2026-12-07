# Public beta installation — recipient local signing

**Preparation, 7 December 2026. No public download is live.** The owner selected recipient-local signing for beta.2/build25. No Developer ID, Apple notarization, certificate purchase or submission is authorized. This is a technical beta installation route; the stable installation gate remains separate. These steps do not add restrictions to GPL rights.

## Verify the download first

Use only the release linked by the project’s approved public GitHub repository. The proposed repository is `olelbis/foldmark-public`; it is not created or reserved by this preparation. Obtain the app ZIP and its matching external .sha256 file from the **same identified release**. Read its final source revision and signing notice. No public-beta checksum is assigned yet: the older local f6d1be5 archive is historical and is not the public deliverable.

In Terminal, change to the directory containing the ZIP and checksum, then run:

```sh
shasum -a 256 -c Foldmark-0.1.0-beta.2-build25-arm64.zip.sha256
```

Continue only if the expected ZIP reports OK. A checksum downloaded from an untrusted replacement source does not establish publisher authenticity. Extract into a new empty directory using Archive Utility or `ditto -x -k`. Keep the original ZIP/checksum, manifest and matching SOURCE-CODE.zip/SOURCE-RECORD.json unchanged. The source companion must accompany the app; GitHub’s automatically generated source archive alone does not include all corresponding third-party sources.

## Sign your own copy

The reference platform is **Apple Silicon / macOS 26.7.3**. The official preparation has an ad-hoc integrity signature, not an Apple-identified publisher signature. Each beta user signs a separate local copy. No Developer account, paid certificate or private signing key is needed for the `-` ad-hoc identity. It does not create notarization or establish publisher trust.

Save work and quit every Foldmark instance before selecting a version. Retain the previous app and whole user-state backup; follow the included UPDATE-RECOVERY.txt. Copies with the same bundle ID share settings/drafts under the same macOS account. Do not use an app cleaner or delete Library folders.

Replace `/path/to/verified-extraction` and `/path/to/new-local-folder` below with your actual directories. The destination must be a **new empty location**, not an existing installation. Run one step at a time and stop on any error:

```sh
codesign --verify --deep --strict "/path/to/verified-extraction/Foldmark.app"
ditto "/path/to/verified-extraction/Foldmark.app" "/path/to/new-local-folder/Foldmark.app"
codesign --force --sign - --timestamp=none "/path/to/new-local-folder/Foldmark.app"
codesign --verify --deep --strict --verbose=2 "/path/to/new-local-folder/Foldmark.app"
codesign --display --verbose=2 "/path/to/new-local-folder/Foldmark.app"
```

The display must report an ad-hoc signature. The command targets this flat app bundle; it does not recursively re-sign arbitrary installed software. Local re-signing can change bundle/executable hashes; the release checksum and manifest describe the original downloaded bytes, not your subsequently modified copy. Keep both identities distinct in a report.

Open your locally signed copy in Finder. Signing does **not** guarantee that Gatekeeper accepts a quarantined download. If macOS offers its per-app Privacy & Security approval, decide whether to use that after checking provenance. If it reports malware, damage, a revoked signature, or no supported opening route, stop and report the exact prompt. Do not disable Gatekeeper globally, strip quarantine, or repeatedly re-sign to hide an error.

Check About against the **final public release manifest**: v0.1.0-beta.2/build25 and its actual clean source revision. Open a disposable Markdown copy, edit, save and reopen before normal work. Keep backups. The current agent’s isolated signing/smoke check is not a downloaded second-Mac Gatekeeper acceptance result.

## Feedback and security — GitHub only

After publication, use the public project’s Issues for bugs/questions, with version/build/source, macOS version, exact prompt and a disposable reproduction. Do not post personal files, paths, drafts, credentials or signing keys. No personal email, phone, messaging account or external contact form is a project support channel.

For vulnerabilities use **Security → Report a vulnerability** on that GitHub repository after private vulnerability reporting is enabled. Never disclose exploit details in public Issues. If the private form is unavailable, open only a neutral issue asking maintainers to enable private reporting, without vulnerability details.

References: [Apple per-app opening guidance](https://support.apple.com/en-us/102445), [codesign signing/verification](https://developer.apple.com/library/archive/technotes/tn2206/), [GitHub private reports](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately).
