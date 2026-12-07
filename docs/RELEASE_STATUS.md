# Current release and repository policy

**7 December 2026 — experimental beta.3 / build 26.** [Release and exact assets](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.3) · [website](https://olelbis.github.io/foldmark-public/) · [Issues](https://github.com/olelbis/foldmark-public/issues). The beta.3 prerelease is public. Pages updates require separate owner approval for deployment.

## Candidate and installation

- Packaged source/tag target: `6e15424eb1b42d0f7dc0633455e6ad0da337196a`; tag `v0.1.0-beta.3`. Later documentation commits do not change the packaged source or ZIPs.
- App ZIP: 104,352,962 bytes; SHA-256 `bbe9960b79e83f5381d3fac643d281b95ef2129bb922f657b3c7f411b7ec4ce3`. [Download checksum](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.3/Foldmark-0.1.0-beta.3-build26-arm64.zip.sha256).
- Complete SOURCE-CODE.zip: 96,619,712 bytes; SHA-256 `f415d84cce36b801bd223583fa452d3cd37b29158ab48ff60e1ea3631f8300fb`. [Download checksum](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.3/SOURCE-CODE.zip.sha256). Keep the matching source record and checksum with the archive.
- Reference: Apple Silicon/macOS26.7.3. [Sign your own local copy](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.3/PUBLIC_BETA_INSTALLATION.md); no Developer ID/Apple notarization. [Back up/update/recover](private-package/UPDATE-RECOVERY.txt); arbitrary downgrade compatibility is not certified.
- Package verification, isolated native smoke and source reconstruction passed. The owner confirmed **Help → Report a Problem** opens the correct issue form.
- Downloaded second-Mac opening/signing/edit/save/conflict/recovery, owner normal use of this exact candidate and co-creator marker/syntax review remain **open**, by explicit experimental-beta decision. Stable readiness and the final stable performance benchmark remain separate.

The [beta.2/build 25 release](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.2) and its [installation guide](PUBLIC_BETA_INSTALLATION.md) remain available for historical reference and rollback. See the [isolated beta.2 ↔ beta.3 results and rollback guidance](M5_PRIVATE_UPDATES.md#public-beta2-and-beta3-transition-evidence) for the exact packages and tested user state.

## Code, identity and contacts

Original code/documentation is GPL-3.0-only with [separate brand terms](../assets/brand/TERMS.md) for Foldmark/logo/Kori and retained third-party notices. No NDA, expiry or noncommercial limitation applies to GPL-covered software. Historical proprietary package records describe their original identified bytes/terms, not this beta.

Use [GitHub Issues](https://github.com/olelbis/foldmark-public/issues) for ordinary feedback and [private vulnerability reporting](https://github.com/olelbis/foldmark-public/security/advisories/new) for sensitive reports. Never disclose exploit details, personal files or credentials in public Issues. GitHub-only contact; no personal email, phone or external form. See [SECURITY.md](../SECURITY.md).

## Main protection and owner bypass

Main requires a PR. Active review ruleset28949545 requires one independent approval, dismissal of stale approvals, latest-push approval and resolved threads for others. Only User46755658, olelbis, has a **permanent pull-request-only bypass** of that review rule. It is not self-approval and does not permit direct main pushes.

Classic branch protection continues to apply to administrators: no force pushes/deletion and conversations resolved. Keep these controls separate from the owner review bypass. Apply/read back the [review ruleset](../.github/public-main-review-ruleset.json) before the [classic protection payload](../.github/public-main-protection.json); the classic payload deliberately has no duplicated review rule. Do not restore an older all-admin-review policy after a merge. No required CI status is invented before actual owner-selected checks are validated.

## Actions, Pages and costs

Actions is reactivated only in the public repository, using reviewed standard hosted runners, SHA-pinned official actions, read-default token, no PR approval permission and approval for all external-fork workflows. Pages publication uses the reviewed main-only manual workflow and github-pages environment with owner review, protected-main deployment and no admin bypass. The owner explicitly approves the launch deployment; future deployments still require approval.

No larger runners, paid plan, Developer ID purchase, registry or private CI run is part of this launch. GitHub's standard public-runner compute is free; short-lived artifacts/cache still require monitoring. No verified account-wide spending cap is inferred. No Packages registry is used: app/source ZIPs are release assets. [GitHub billing](https://docs.github.com/en/actions/concepts/billing-and-usage).

## Development and history

After launch, develop/report/contribute in foldmark-public. The old foldmark repository is retained privately as historical archive; do not mirror its commits, Issues, PRs or operational logs. Earlier build/CI/PR links can point to that restricted archive; their measurements remain dated evidence and are not public-destination CI results.

The [documentation index](README.md) distinguishes current user/policy guides from historical per-build validation and fixtures. Earlier “not published/private preparation” statements in dated records describe that time; this page, current installation guide, licence/security/contribution policy and actual release take precedence for present use. Never relabel an old capture, scan, package or deferred check as a new passing result.
