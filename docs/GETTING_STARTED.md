# Your first document in Foldmark

**Current public-beta policy, 7 December 2026:** [beta.2/build25, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

**Public beta.2 preparation,7 December 2026:** [privacy/repository/Pages plan](PUBLIC_BETA_PUBLICATION.md), [recipient-local signing](PUBLIC_BETA_INSTALLATION.md) and [release draft](releases/beta2-release-draft.md). The owner selected local signing for beta users and GitHub-only contacts; no Developer ID purchase or Apple submission. Existing archives are unchanged; a fresh clean public-source identity/package and separate publication approval remain required. Stable signing/acceptance gates remain unchanged.

**GPL migration integrated in [PR #107](https://github.com/olelbis/foldmark/pull/107) on 7 December 2026 (`c5ff207`), beta.2/build25:** [current policy](../LICENSING.md) and [source/package requirements](GPL_DISTRIBUTION.md) supersede proprietary/NDA/stable-use restrictions for new builds. Historical artifact identities and results below remain unchanged. The latest local package is now [GPL beta.2/build25 from clean `f6d1be5`](M5_BETA2_CANDIDATE.md), with corresponding source, successful source reconstruction and isolated extracted smoke. The owner’s .md app was replaced with that verified app while preserving its profile. No public repository, delivery, release or deployment is claimed.

The current reference platform is Apple Silicon with macOS 26.7.3. Private evaluation uses an owner-authorized package; [compatibility and installation status](COMPATIBILITY.md) distinguishes the prepared package from current development builds.

This guide describes the experimental beta editing workflow; start with the [public installation/signing guide](PUBLIC_BETA_INSTALLATION.md). The [private stable installation/signing path](M5_PRIVATE_INSTALLATION.md) is a separate proposal, with no current notarized build or automatic update promise.

In alpha.17, the header **File** menu groups New, New from template, Open, Save and Save As; **Export** groups HTML and PDF. **Copy formatted** stays beside them. The native macOS File menu and shortcuts also remain available. [Merged scope and review](M4_APP_MENUS.md).

For a replacement private package, first follow the [update, backup and recovery instructions](private-package/UPDATE-RECOVERY.txt); the app shares user data across versions and a downgrade needs pair-specific evidence.

Open Foldmark on your Mac. If you need to build the development app, follow the [macOS build instructions](../README.md#development).

1. Choose **File → New** (⌘N) for a blank document. To work on an existing Markdown file, choose **File → Open…** (⌘O) and select the file. To practice on a copy, use **Save As…** (⇧⌘S) before editing.
2. Choose **Visual**, click in the document and type a line such as `Today’s notes`. Select the word `notes` and click **Bold** in the formatting toolbar.
3. Choose **Markdown**. The same line now shows the formatting marks around the word, as in `Today’s **notes**`. Change `Today’s` to `Monday’s`, then switch back to **Visual**. You should see “Monday’s notes” with **notes** in bold.
4. Press **⌘S** to save. For a new document, choose a folder and a name such as `notes.md`. The window title shows the filename and the unsaved-change marker clears. Later saves update this file.
5. To check your saved work, press **⌘O** and reopen the file you just saved. Choose **Visual** to read the line or **Markdown** to see its source.

For a longer document, choose **Outline** in the sidebar and click a heading to jump there in either editor mode. Choose **Recent** to return to saved file entries. The **− / +** control hides or shows the selected panel; its view and visibility are remembered on this Mac. **⌘⌥O** opens or hides Outline. [Details and current review status](M4_OUTLINE.md).

In a table, click an existing cell to edit its content and choose the alignment of its whole column. **Apply cell** keeps you in Visual; **Cancel** or Escape leaves the file unchanged. Write plain text, select words and choose **B**, **I** or **Link** to format them without typing Markdown. The preview shows the result; the field also exposes its generated inline Markdown. Draft Undo/Redo stays inside the form until Apply cell. Add or remove rows/columns in Markdown mode. [Table editing scope and limits](M4_TABLES.md).

For table structure changes, including deleting a whole table or replacing a selection containing one, switch to Markdown mode. In Visual, select a cell to edit its contents. The integrated [alpha.21 feedback correction](M4_TABLE_SELECTION_FEEDBACK.md) explains refused direct edits; it is included in the locally prepared alpha.21 package and has completed isolated agent-native verification; PR #100 is merged.
