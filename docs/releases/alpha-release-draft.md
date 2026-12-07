# First alpha release notes — planning draft

**Not published.** Do not create an application release until the alpha runs and its checks pass. The final version number follows the actual scope achieved in the roadmap.

## Before publication

- Describe only implemented behavior.
- State the supported platform, installation path, and signing status.
- Label the zero-cost macOS alpha as lacking Developer ID and notarization. Test and explain macOS's per-app approval flow on a separate Mac; never ask users to disable Gatekeeper globally.
- Attach actual artifacts and checksums if distributing binaries.
- Link the test, coverage, smoke, static-analysis, and vulnerability-check evidence for the tagged commit.
- List limitations, unsupported Markdown syntax, and recovery instructions.
- Update the website to match the alpha's actual functionality.
- Obtain explicit owner approval for tag creation and release publication.

The private application repository contains a local development app and website preview. Neither is a published alpha, and the repository will remain private. First choose a separate public site/download host, settle the license and co-creator rights, complete the [publication audit](../PUBLICATION_AUDIT.md) and exact release-notice review, then approve the Apple Silicon artifact and publication steps separately. Test the package downloaded from the chosen host on another Apple Silicon Mac.
