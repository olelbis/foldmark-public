# M3 Copy code

## Scope

Merged [PR #54](https://github.com/olelbis/foldmark/pull/54) places a **Copy code** button beside the language label of each nonempty fenced block in Visual. It copies the parser-recognized code text as `text/plain` through the native macOS pasteboard. The fence, info string and surrounding Markdown are excluded. Empty blocks disable the button. Markdown mode retains ordinary text selection and copy; the browser preview does not expose the native button.

Copying neither saves nor edits the document, moves the caret, or adds an Undo step. Success and native pasteboard errors appear in the existing dismissible notice area. No new runtime dependency is introduced.

## Checks and limits

Frontend tests cover two neighboring blocks, Unicode, an interior blank line, source preservation, an empty block, failed native copy and mode switching. Go tests cover the exact text handed to AppKit, empty and oversized payloads, and native errors. The new native method uses AppKit to publish only `NSPasteboardTypeString`.

Local automated results: 377 frontend tests, 83 Chromium smoke tests, frontend line coverage 97.67%, and Go desktop race tests with critical-package coverage 90.26%. The packaged native smoke passed on macOS 26.7.1; a [real screenshot](screenshots/m3-copy-code-native-2026-11-12.jpg) shows the disposable review document and three buttons. The owner confirmed that both populated blocks paste only their own code, the empty block stays inactive and the Markdown remains unchanged. All three PR #54 checks passed; its CI measured 90.5% Go statements and 97.67% frontend lines. Native paste behavior can differ in destination editors; this command promises plain code text, not destination-specific syntax highlighting or a Teams language selection.
