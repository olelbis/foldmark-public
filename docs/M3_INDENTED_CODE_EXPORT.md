# M3 indented-code export correction

**Status:** [PR #67](https://github.com/olelbis/foldmark/pull/67) merged as `9fb8baa`, `v0.1.0-alpha.4`, build `4`. Both final CI jobs passed. No release or site deployment is implied.

The GFM parser includes line breaks at the end of each `CodeText` span in an indented `CodeBlock`. The shared rich-output renderer previously joined those spans with another newline, so two adjacent four-space-indented code lines gained an empty line in HTML, formatted copy and PDF. The correction joins the existing spans directly. Fenced code uses the same renderer and retains its existing language label and literal escaping.

Seven renderer tests cover adjacent indented lines, intentional and trailing blank lines, escaped markup, adjacent fenced lines and a fenced trailing blank line. The shared renderer supplies HTML export, formatted copy and the native PDF input. The source document is read but not changed by this correction. The parser's established treatment of trailing source newlines remains unchanged.

Final PR #67 CI passed 497 frontend tests (one existing diagnostic skipped), 151 Chromium checks, dependency and Go vulnerability scans, and packaged macOS smoke. Frontend coverage was 97.83% lines and 88.56% branches; the macOS Go artifact measured 85.3% overall and 90.3% critical statements. [Editor CI](https://github.com/olelbis/foldmark/actions/runs/43947351464) · [macOS CI](https://github.com/olelbis/foldmark/actions/runs/43947351252).

Local native review on 16 November 2026: the generated app plist has product version `0.1.0` and bundle build `4`. A disposable PDF exported from `code.md` shows adjacent `first();`/`second();`, one intentional blank line before `third();`, and an intentional blank line in a separate JS fenced block. The one-page rendered PDF shows no clipping; extracted text includes all lines once and alpha.4/build-4 provenance. PDF text extraction does not encode visual blank lines, so the rendered page was inspected too. This is an agent-run native check, not an owner acceptance or a published package.
