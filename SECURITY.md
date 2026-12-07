# Security policy

Foldmark beta.3/build 26 is an **experimental prerelease**. Source and ordinary feedback are public on [foldmark-public](https://github.com/olelbis/foldmark-public); experimental status does not waive security-reporting or data-loss requirements.

## Report privately

Use [Security → Report a vulnerability](https://github.com/olelbis/foldmark-public/security/advisories/new). If the private form is unavailable, open only a neutral issue asking maintainers to enable private reporting, without vulnerability or exploit details. Never put secrets, private documents, crash drafts or security exploit details into public Issues/PRs. The former private-repository `Security:` issue workflow is historical and must not be used on this public tracker. All contact is through GitHub; no personal email, phone or external form.

Include the actual version/build/source, macOS version, impact and a minimal disposable reproduction. Maintainers triage and coordinate fixes/disclosure; no response-time SLA is promised.

## Supported versions and limits

| Scope | Status |
| --- | --- |
| beta.3/build 26 and current main | Experimental feedback/security fixes; no stable support promise |
| [beta.2/build 25](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.2) | Previous experimental prerelease retained for reference and rollback |
| Earlier internal alpha/beta packages | Historical records; not maintained as separate public releases |
| Stable release | None yet |

Downloaded second-Mac acceptance, owner normal use of this exact candidate and co-creator marker/syntax review remain openly deferred under the experimental decision. No Apple Developer ID/notarization. Verify checksums and [sign your own local copy](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.3/PUBLIC_BETA_INSTALLATION.md); local signing does not authenticate a publisher. Core editing works locally; draft recovery is unencrypted and not version history. See [current status](docs/RELEASE_STATUS.md).

## Dependency checks

`pnpm --dir frontend audit:dependencies` runs the standard unfiltered pnpm audit of runtime and development dependencies at the high-severity threshold. All high/critical findings block the gate; no advisory exception or ignore list is configured. The [temporary picomatch exception](docs/PICOMATCH_EXCEPTION.md) was retired after the official advisory withdrawal and a clean plain audit on 19 November 2026. Withdrawal does not establish that the unchanged package is patched or free of every vulnerability. Go reachability scans and the other engineering gates remain required.


## Private package integrity

The [local private packager](docs/PRIVATE_PACKAGING.md) binds reviewed app/material hashes to recorded build identity and verifies an allowlisted archive. A matching checksum detects changed bytes relative to a separately trusted reference; it does not authenticate an unknown sender. Embedded source markers, ad-hoc signatures and local records are consistency evidence, not cryptographic source-to-binary attestation, notarization or delivery approval. New GPL source requires reviewed corresponding-source archive/build instructions and matching upstream notices; historical proprietary packages retain their original agreement records. Source hashes do not prove legal completeness or rebuildability. REVIEW artifacts are not for delivery; preserve existing identified packages and do not publish private material.

The [local beta/stable producer adaptation](docs/M5_BETA_STABLE_PACKAGING.md) adds explicit policy/schema 2 and requires an independently supplied expected Team ID for Developer ID archives. Code integrity/certificate requirement, runtime/timestamp/debug policy and local ticket checks run with network denied on actual reconstructed app bytes. These do not establish online revocation status, normal Gatekeeper opening or owner release approval; no native signed-candidate acceptance exists yet. New GPL stable builds retain the signing gates but use matching GPL source materials rather than bespoke stable-use agreements. Legacy schema-1 alpha verification retains its documented structural/hash/source checks. No signing, stapling, credential access or submission is implemented.
