# M3 GFM table preview

**Current follow-up:** [PR #86](https://github.com/olelbis/foldmark/pull/86), alpha.14/build 14, adds [existing-cell content and column alignment editing in Visual](M4_TABLES.md). The evidence below describes the original read-only M3 implementation and its later transfer protections.

## Original M3 scope

[PR #31](https://github.com/olelbis/foldmark/pull/31) merged read-only GFM table display in Visual mode. The delimiter row sets left, center or right alignment. Supported emphasis, strong emphasis, inline code and inline-link labels render through DOM text nodes and fixed semantic elements; document HTML cannot execute and preview links are not navigable. A label explains that cells are edited in Markdown mode. The Visual transaction guard rejects changes within the table source; switching modes and Undo keep the authoritative Markdown intact. No dependency was added.

That M3 slice was a read-only layout preview. Unimplemented inline constructs inside cells remain literal. The M4 cell/alignment implementation merged separately in PR #86 as alpha.14/build 14. HTML rendering handles GFM table alignment; formatted copy and PDF export were merged later in PRs #53 and #56.

## Evidence

- Unit tests cover parsed cells, alignment, safe inline styling, inert HTML, exact source, rejected Visual changes and adjacent text changes. Existing parser parity fixtures remain unchanged; the new table sample is isolated in `testdata/visual/`.
- Frontend: 264 passed, 1 skipped; 97.86% line and 88.63% branch coverage in the final local run. TypeScript check and production build passed.
- Browser: 72/72 production smoke checks passed, including an opened table fixture, source round trip, Markdown cell edit and Visual Undo. One obsolete literal-table assertion was corrected before the clean full rerun.
- Native Apple Silicon build: packaged successfully with macOS 26.7.1 minimum; packaged smoke and strict code-signature verification passed. The real [Visual](screenshots/m3-tables-visual-2026-11-02.jpg) and [Markdown](screenshots/m3-tables-source-2026-11-02.jpg) captures are from local `3d2d23d-dirty` on 2026-11-02 using a disposable document.
- Go race tests and `go vet` passed. App `govulncheck` and frontend `pnpm audit --audit-level=high` found no known vulnerabilities. All nine site tests and the local HTTP/allowlist smoke passed.

The owner confirmed the updated native table, the rendered bold cell, the Visual/Markdown round trip and Undo on 2026-11-02. [Editor CI](https://github.com/olelbis/foldmark/actions/runs/41524495091) measured 97.86% frontend line and 88.63% branch coverage; [desktop CI](https://github.com/olelbis/foldmark/actions/runs/41524495145) measured 86.4% Go statement coverage and passed native smoke; [site CI](https://github.com/olelbis/foldmark/actions/runs/41524495148) passed. All three checks succeeded before the owner merged PR #31. Duckbreast was requested as reviewer, but no formal review was recorded. No release is claimed.


## Pointer-geometry follow-up (merged in PR #61)

The focused [table/code pointer audit](M3_BLOCK_POINTER.md) reproduces pointer placement, selection and formatted-drag defects caused by external vertical margins after table widgets and adjacent code blocks. [PR #61](https://github.com/olelbis/foldmark/pull/61) merged the correction that moves the confirmed spacing into measured dimensions. Owner review also reproduced paste/drop boundary defects: transfers after a table now retain a blank separator, while hidden fence lines/labels and protected code gaps reject transfers without deleting their source. Markdown mode remains available for deliberate source edits. The owner retried the native cases and withdrew the final residual report; both final-head CI checks passed before merge. No application release includes this change yet.
