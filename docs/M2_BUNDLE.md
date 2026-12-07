# M2 frontend bundle review

Reviewed on 2026-10-25 from `chore/m2-bundle-review`, based on `main` at `3c5a9d6`. This is a production frontend build review, not an alpha package or downloaded-app test.

## Reproduce the measurement

With Node 24.19.0, pnpm 11.25.0 and the committed lockfile, run `pnpm --dir frontend build`. The command passes TypeScript checking and Vite 8.3.5 compilation. `pnpm --dir frontend test` also passes all 100 tests in 11 files. Inspect `frontend/dist/assets/*.js` and its generated `.js.map`; both are ignored build output. The measured build contains one JavaScript file, one CSS file and an HTML entry point.

| Output | Measured size |
| --- | ---: |
| `index-B_6HTiFa.js` | 527,012 bytes minified (527.01 kB decimal) |
| Same JS, Python `gzip.compress(..., compresslevel=9, mtime=0)` | 179,389 bytes |
| Same JS, Vite's reported gzip estimate | 183.05 kB |
| JavaScript source map | 2,133,784 bytes; development artifact, not part of the JS payload |

The JavaScript SHA-256 is `a6ecc6fff4c3698a03985df1456f3d6eeb184fe077e6a69410a1a42351e63948`. Vite still reports its default warning for chunks larger than 500 kB; the warning limit was not raised.

## Duplication and decision

The source map lists 31 original source paths: 19 third-party modules and 12 owned modules. `@codemirror/state`, `@codemirror/view` and `@lezer/markdown` each occur once, and no package/version root occurs twice. `prosemirror-markdown` is used for research/tests and is absent from the production bundle. This establishes no duplicated editor or Markdown parser module in the generated build at source-map granularity; it is not a byte-by-byte audit of generated functions.

The pinned `@codemirror/lang-markdown` also imports HTML support, which pulls in distinct HTML, CSS and JavaScript language helpers. An independent scratch review estimated that replacing `markdown()` with CommonMark support would reduce the minified JS from 527,012 to 341,527 bytes (185,485 bytes less). Its gzip comparison suggested about 69 kB less, but used Node 22.23.4 and a different gzip result, so that compressed figure is not a pinned-build measurement. The alternative was not integrated or accepted here.

That replacement would remove automatic HTML tag closing, indentation after an HTML opening tag and context-specific `Mod-/` comments in `<script>`/`<style>`. HTML/CSS/JavaScript highlighting or nested parsing may also differ and would need targeted browser and native regression checks. The independent scratch review passed the existing 100 frontend tests, but did not run those smoke checks. This is a product behavior tradeoff, not a safe size-only change.

The same review found a possible 670-byte minified saving by disabling Vite's modulepreload polyfill. This would not change the current single-file app, but is too small to justify configuration churn and would need reconsideration if future builds split modules. Splitting the existing payload into chunks would only silence the per-chunk warning without reducing total loaded bytes.

The owner chose to keep the existing HTML editing behavior for M2. Foldmark loads this JS locally, with no network download cost during normal use, and no startup or document-performance problem has been measured. No application-code or dependency change is made, and the Vite warning remains visible. Revisit the tradeoff only if measured performance or the M3 syntax policy warrants it.

The source map is 2,133,784 bytes and `frontend/assets.go` embeds all of `dist` into the desktop binary. Whether it belongs in a distributed alpha is a separate M2 packaging decision; measure the exact app artifact before changing the build configuration.

This review does not establish macOS compatibility, installation behavior or release-artifact notices. Those remain in the M2 alpha gate.
