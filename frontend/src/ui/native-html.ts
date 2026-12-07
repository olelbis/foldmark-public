// SPDX-License-Identifier: GPL-3.0-only
import { renderMarkdownHtml } from "../editor/html";
import type { HtmlResult, HtmlSource, ImageResolver, ResolvedImage } from "../editor/html";
import type { DesktopBridge } from "./desktop";

const maxImageBytes = 8 * 1024 * 1024;
const rasterTypes: readonly ResolvedImage["mediaType"][] = ["image/png", "image/jpeg", "image/gif", "image/webp"];

/** Adapt the native rooted-file resolver to the HTML renderer's byte contract. */
export function nativeHtmlImageResolver(bridge: Pick<DesktopBridge, "ResolveImage">): ImageResolver {
  return async (relativePath) => {
    // ResolveImage checks every path component against the selected document
    // directory and returns an empty string for a missing image.
    const dataUrl = await bridge.ResolveImage(relativePath);
    if (!dataUrl) { return null; }
    const mediaType = rasterTypes.find((type) => dataUrl.startsWith(`data:${type};base64,`));
    if (!mediaType) { throw new TypeError("Native image has an unsupported media type"); }
    const encoded = dataUrl.slice(`data:${mediaType};base64,`.length);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length > 4 * Math.ceil(maxImageBytes / 3)) {
      throw new TypeError("Native image has invalid or oversized base64 data");
    }
    const binary = atob(encoded);
    if (binary.length > maxImageBytes) { throw new TypeError("Native image exceeds the 8 MiB limit"); }
    return { mediaType, bytes: Uint8Array.from(binary, (character) => character.charCodeAt(0)) };
  };
}

/** Render current Markdown through the same native access used by Visual previews. */
export function renderNativeMarkdownHtml(source: string, metadata: HtmlSource, bridge: Pick<DesktopBridge, "ResolveImage">): Promise<HtmlResult> {
  return renderMarkdownHtml(source, metadata, nativeHtmlImageResolver(bridge));
}

/** Wrap the inert fragment in one portable file with no remote scripts or assets. */
export function standaloneHtml(filename: string, fragment: string, pdf = false): string {
  const title = filename.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
  return `<!doctype html>
<html lang="en"${pdf ? ' class="fm-pdf"' : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title}</title><style>
:root { color-scheme: light dark; font-family: system-ui, -apple-system, sans-serif; line-height: 1.55; }
body { max-width: 56rem; margin: 3rem auto; padding: 0 1.5rem; color: #152b3a; background: #f5f4ed; }
h1, h2, h3 { line-height: 1.2; }
a { color: #126e71; }
img { max-width: 100%; height: auto; }
pre { overflow: auto; padding: 1rem; background: #e4eeeb; border-radius: .4rem; }
code { font-family: ui-monospace, monospace; }
.fm-code-language { display: block; margin: .75rem 0 -.5rem; color: #126e71; font-size: .78rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
table { border-collapse: collapse; display: block; overflow-x: auto; }
th, td { border: 1px solid #a7bbb9; padding: .4rem .7rem; }
blockquote { border-left: 3px solid #74bab5; margin-left: 0; padding-left: 1rem; }
.fm-task { list-style: none; }
hr { border: 0; border-top: 1px solid #a7bbb9; }
.fm-missing-image { color: #9a4b37; }
footer { margin-top: 3rem; padding-top: 1rem; border-top: 1px solid #a7bbb9; font-size: .85rem; color: #58676b; }
.fm-export-meta { margin-bottom: 2rem; border-bottom: 1px solid #a7bbb9; }
.fm-export-meta p { font-size: .85rem; color: #58676b; }
.fm-pdf { color-scheme: light; font-size: 10px; }
.fm-pdf body { color: #152b3a; background: #fff; }
.fm-pdf a { color: #126e71; }
.fm-pdf pre { background: #e4eeeb; }
.fm-pdf .fm-code-language { color: #126e71; }
.fm-pdf img { max-height: 15rem; object-fit: contain; }
.fm-pdf footer, .fm-pdf .fm-export-meta p { color: #58676b; }
@media (prefers-color-scheme: dark) {
  body { color: #f5f4ed; background: #101c24; }
  a { color: #80d0c9; }
  pre { background: #243f42; }
  .fm-code-language { color: #80d0c9; }
  th, td, footer { border-color: #557471; }
  footer { color: #b8c7c7; }
}
@media print {
  body { max-width: none; margin: 0; padding: 0; color: #000; background: #fff; }
  pre { white-space: pre-wrap; break-inside: avoid; }
  table { display: table; overflow: visible; }
  tr, img, blockquote { break-inside: avoid; }
}
</style></head><body><main>${fragment}</main></body></html>\n`;
}
