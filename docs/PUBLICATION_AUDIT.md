# Beta.2 privacy review — 7 December 2026

**Current public-beta policy, 7 December 2026:** [beta.2/build25, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

[Current publication preparation](PUBLIC_BETA_PUBLICATION.md) records the fresh 339-commit/2,771-blob scan, clean-snapshot proposal, GitHub-only contacts and GitHub Pages choice. The older audit below is retained as historical evidence. No personal author-email value is reproduced here. Two non-noreply email identities remain in private history; do not make that existing history public. Four machine-specific path details in three current documents were generalized without changing test evidence. The old f6d1be5 source archive retains those details and is not the final public deliverable. A new approved clean-source build/receipt is required; old bytes/hashes stay unchanged.

The site allowlist’s three native images were visually reviewed. All 67 tracked screenshots were screened locally with OCR and ImageIO metadata; two email-looking flags are reserved example.com fixtures, and one UserComment flag is the literal Screenshot. No owner-home OCR flag or personal metadata was identified in that bounded review. It does not certify every possible private context or author right. Source notices and required upstream identities remain intact. No publication or contact message.

# Current private-distribution decision

**GPL migration integrated in [PR #107](https://github.com/olelbis/foldmark/pull/107) on 7 December 2026 (`c5ff207`), beta.2/build25:** [current policy](../LICENSING.md) and [source/package requirements](GPL_DISTRIBUTION.md) supersede proprietary/NDA/stable-use restrictions for new builds. Historical artifact identities and results below remain unchanged. The latest local package is now [GPL beta.2/build25 from clean `f6d1be5`](M5_BETA2_CANDIDATE.md), with corresponding source, successful source reconstruction and isolated extracted smoke. The owner’s .md app was replaced with that verified app while preserving its profile. No public repository, delivery, release or deployment is claimed.

The6 December 2026 owner decision selects GPL-3.0-only code and separate brand rights, superseding the 25 November proprietary source policy. [Current policy](../LICENSING.md) and [ADR-016](DECISIONS.md#adr-016--gpl-30-only-code-and-separate-brand-identity) apply. The historical scan below is not a fresh privacy/rights audit or publication approval. Source companions must exclude .git history/ignored private inputs; public hosting/history exposure and any exact deliverable still need review and owner instruction.

# Pre-publication repository review

Reviewed 2026-10-24 for the planned GPL-3.0-only migration. This is a review of the local reachable Git history and checked-in assets, **not** approval to publish a release. The application repository will remain private; a separate public site and download host is still to be chosen.

## Scope and findings

- `git --all` exposed 27 reachable commits, 115 historical paths and 320 unique blobs (about 9.3 MB of blob data). No tags or extra remote branches were present at review time.
- Two commit-author identities occur: one uses a personal email address, the other GitHub's `noreply` address. They appear to represent the project owner; authorship strings alone do not prove rights to every contribution. **The personal email remains in old commits; do not publish this repository's history as part of the separate distribution.**
- The first revision of this audit also included that address in the document text. Removing it from the current file does not remove the old Git blob. On 2026-10-24 the owner chose to keep this repository and accepted that the old email metadata could be visible if it became public; the later decision is to keep it private. Future local commits in this checkout use GitHub `noreply`.
- A byte-pattern screen of every reachable blob found no common token/private-key prefixes, obvious password assignments, corporate email addresses or absolute `/Users/.../` paths. This does not detect every secret, credential format or sensitive context. GitHub Issues, PRs, settings and stored Actions secrets were outside this local review.
- Seven checked-in screenshots were viewed. They show disposable Foldmark examples and interface dialogs, not personal documents. Five JPEGs have only EXIF structure and pixel-dimension tags; no camera, GPS or author tags were observed. The PNGs had no observed EXIF marker.
- Brand prompts and generated-image provenance are recorded in [BRAND.md](BRAND.md) and [PROMPTS.md](../assets/brand/PROMPTS.md). The owner selected separate [brand terms](../assets/brand/TERMS.md) for the name, mascot, logos and icons.
- The current Go and frontend inventories list permissive licenses plus MPL-2.0 for `lightningcss` build-only packages. No GPL-only dependency was identified. Those inventories are snapshots, not substitutes for notices in a shipped binary. Recheck the exact release graph and bundle before publication.
- Older revisions carried an MIT license. The new GPL-3.0-only notice applies to the migrated project tree; prior MIT grants cannot be revoked retrospectively. Publishing this repository would expose the older history and its author metadata, so the separate public distribution must exclude that history.

## Remaining publication checks

Before public distribution, choose and review a separate host, confirm contributor rights with the owner and co-creator, inspect the exact release artifact and notices, and obtain separate owner approval for the tag, binary publication and site deployment. Audit every file and metadata item copied to that host; do not copy this repository's Git history, Issues or PRs. The current local scan is evidence, not a guarantee that the entire history contains no sensitive material.
