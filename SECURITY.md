# Security policy

Foldmark is preparing experimental beta.2 in the currently private [foldmark-public repository](https://github.com/olelbis/foldmark-public). No application download has been published yet. Public visibility and security-form activation require explicit approval.

## Public-beta reporting preparation

The owner selected **GitHub-only** product contacts. The [public-beta proposal](docs/PUBLIC_BETA_PUBLICATION.md) requires enabling and verifying GitHub private vulnerability reporting on the approved public repository before its first download. That repository/form is not live in this preparation. Once enabled, use **Security → Report a vulnerability**; if unavailable, open only a neutral issue asking maintainers to enable private reporting, without exploit details. No personal email, phone, messaging account or external contact form is a project security channel. The existing private-repository instructions below apply until activation. After activation use [the private security form](https://github.com/olelbis/foldmark-public/security/advisories/new); if unavailable, open only a neutral issue asking for private reporting, without vulnerability details. Never apply the private-repository issue instructions below to public Issues. Experimental status does not waive this security-reporting gate.

## Supported versions

| Version | Security support |
| --- | --- |
| Current `main` development build | Security fixes are prepared and reviewed here. |
| Earlier internal alpha builds | Not distributed or maintained as separate releases. |
| Public releases | None yet. |

## Reporting a vulnerability

If you have access to this private repository, open a **private repository issue** with a title beginning `Security:` and label it as a security report if the label is available. Describe the affected build, impact, and minimal reproduction using disposable files. Do not include credentials, personal documents, real customer data, or sensitive screenshots. Repository issues are visible to its collaborators; use an existing private GitHub route with the maintainers if the report itself needs narrower access.

Do not post vulnerability details in a public issue, discussion, pull request, or website comment. GitHub's external private vulnerability reporting is not available for this private repository. There is no public reporting channel while Foldmark has no public distribution. Before the first public download, maintainers will publish an appropriate private contact route and update this policy.

The maintainers will triage reports, reproduce them with safe fixtures, coordinate a fix and disclosure, and update the affected-version guidance when a release exists. No response-time or disclosure deadline is promised during private development.

This policy is reviewed for every pull request and updated when supported versions, reporting access or security behavior change. Known limitations are reviewed in the same PR.

## Dependency checks

`pnpm --dir frontend audit:dependencies` runs the standard unfiltered pnpm audit of runtime and development dependencies at the high-severity threshold. All high/critical findings block the gate; no advisory exception or ignore list is configured. The [temporary picomatch exception](docs/PICOMATCH_EXCEPTION.md) was retired after the official advisory withdrawal and a clean plain audit on 19 November 2026. Withdrawal does not establish that the unchanged package is patched or free of every vulnerability. Go reachability scans and the other engineering gates remain required.


## Private package integrity

The [local private packager](docs/PRIVATE_PACKAGING.md) binds reviewed app/material hashes to recorded build identity and verifies an allowlisted archive. A matching checksum detects changed bytes relative to a separately trusted reference; it does not authenticate an unknown sender. Embedded source markers, ad-hoc signatures and local records are consistency evidence, not cryptographic source-to-binary attestation, notarization or delivery approval. New GPL source requires reviewed corresponding-source archive/build instructions and matching upstream notices; historical proprietary packages retain their original agreement records. Source hashes do not prove legal completeness or rebuildability. REVIEW artifacts are not for delivery; preserve existing identified packages and do not publish private material.

The [local beta/stable producer adaptation](docs/M5_BETA_STABLE_PACKAGING.md) adds explicit policy/schema 2 and requires an independently supplied expected Team ID for Developer ID archives. Code integrity/certificate requirement, runtime/timestamp/debug policy and local ticket checks run with network denied on actual reconstructed app bytes. These do not establish online revocation status, normal Gatekeeper opening or owner release approval; no native signed-candidate acceptance exists yet. New GPL stable builds retain the signing gates but use matching GPL source materials rather than bespoke stable-use agreements. Legacy schema-1 alpha verification retains its documented structural/hash/source checks. No signing, stapling, credential access or submission is implemented.
