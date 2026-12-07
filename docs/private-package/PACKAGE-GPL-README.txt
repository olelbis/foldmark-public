FOLDMARK - GPL-3.0-ONLY PACKAGE
Apple Silicon / macOS 26.7.3 reference baseline.

Your rights to run, study, modify and redistribute GPL-covered software,
including commercially, follow LICENSE-FOLDMARK.txt. There is no 90-day expiry,
evaluation-only use restriction, forwarding ban or NDA prerequisite for that
software or its corresponding source. Brand and third-party notices remain
separate. No warranty beyond applicable law or an independently offered warranty.

SOURCE-CODE.zip and SOURCE-RECORD.json accompany this exact build. Read
SOURCE-INSTRUCTIONS.txt for the source layout, build instructions and limits of
local source checks. A private repository URL alone is not corresponding-source
delivery. Preserve the GPL and upstream notices when redistributing. Clearly
identify modifications; do not imply that a fork is an official Foldmark release.

Before replacing the app, read UPDATE-RECOVERY.txt. Save work, quit all copies,
back up documents/assets and user state, verify the independently trusted ZIP
checksum and replace only the app. Test disposable copies first; no arbitrary
downgrade is promised. The manifest identifies actual signing policy. Ad-hoc
builds are not Developer ID/notarized; use only the trusted per-app macOS opening
flow if offered. Developer ID builds must match the expected publisher and ticket;
report unexpected trust failures. Never disable Gatekeeper or strip quarantine.

The project has not approved publication/delivery through this preparation alone;
that is a maintainer workflow limit, not a restriction on recipient GPL rights.
REPORT-TEST.md is voluntary feedback using disposable content. No personal data,
credentials, real drafts or signing keys belong in reports or source archives.

RECIPIENT-LOCAL SIGNING - ONLY FOR THE SELECTED AD-HOC PUBLIC BETA ROUTE
These extra steps apply only when the release notes select recipient-local
signing and MANIFEST.json declares signing=adhoc-evaluation, purpose=evaluation.
They do not change the Developer ID/stable trust path described above.
Verify the original ZIP/checksum before changing a local copy. Keep the archive,
manifest and source companion unchanged. The selected ad-hoc public beta has no Developer ID
publisher identity or Apple notarization. Users sign a separate local app copy:
  codesign --force --sign - --timestamp=none "/path/to/local-copy/Foldmark.app"
  codesign --verify --deep --strict "/path/to/local-copy/Foldmark.app"
Local signing can change app hashes and is not publisher authentication or a
Gatekeeper guarantee. Read the selected source's docs/PUBLIC_BETA_INSTALLATION.md
inside SOURCE-CODE.zip for copy/verification/backup and per-app opening steps.
Never overwrite an existing working app as a signing experiment, disable
Gatekeeper globally or strip quarantine. Stop on unexpected security warnings.
Product feedback and private vulnerability reports use the approved public
GitHub project's Issues/Security reporting only. No personal contact details.
Public endpoint activation remains a separate owner-approved operation.
