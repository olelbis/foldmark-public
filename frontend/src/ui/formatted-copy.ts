// SPDX-License-Identifier: GPL-3.0-only

/** Keep presentation on the copied nodes: mail and chat editors drop page stylesheets. */
const inlineStyles: Readonly<Record<string, string>> = {
  A: "color:#126e71;text-decoration:underline",
  BLOCKQUOTE: "border-left:3px solid #74bab5;margin:1em 0;padding-left:1em",
  CODE: "font-family:ui-monospace,monospace",
  FOOTER: "border-top:1px solid #a7bbb9;color:#58676b;font-size:0.85em;margin-top:2em;padding-top:0.8em",
  H1: "font-size:2em;font-weight:700;line-height:1.2",
  H2: "font-size:1.5em;font-weight:700;line-height:1.25",
  H3: "font-size:1.25em;font-weight:700;line-height:1.3",
  H4: "font-size:1.1em;font-weight:700",
  H5: "font-size:1em;font-weight:700",
  H6: "font-size:1em;font-weight:700",
  HR: "border:0;border-top:1px solid #a7bbb9",
  IMG: "max-width:100%;height:auto",
  PRE: "background:#e4eeeb;border-radius:0.4em;padding:1em;white-space:pre-wrap",
  TABLE: "border-collapse:collapse",
  TD: "border:1px solid #a7bbb9;padding:0.4em 0.7em",
  TH: "border:1px solid #a7bbb9;padding:0.4em 0.7em",
};

/** Copy the renderer's inert fragment with styles that survive rich-text paste. */
export function formattedClipboardHtml(fragment: string): string {
  const document = new DOMParser().parseFromString(`<main>${fragment}</main>`, "text/html");
  const main = document.querySelector("main");
  if (!main) { throw new Error("Formatted copy could not prepare the document"); }
  // Rich-text destinations commonly discard disabled form controls. A literal
  // check glyph survives paste while preserving the list text and state.
  for (const checkbox of main.querySelectorAll('input[type="checkbox"]')) {
    const mark = document.createElement("span");
    mark.textContent = checkbox.hasAttribute("checked") ? "☑" : "☐";
    checkbox.replaceWith(mark);
  }
  // Keep the renderer's semantic <pre><code> structure. Some destinations
  // discard its background, but replacing it with a table or paragraph changes
  // the pasted block structure in Outlook and Teams.
  for (const element of main.querySelectorAll<HTMLElement>("*")) {
    const style = inlineStyles[element.tagName];
    if (style) { element.setAttribute("style", [element.getAttribute("style"), style].filter(Boolean).join(";")); }
    if (element.classList.contains("fm-code-language")) {
      element.setAttribute("style", "display:block;color:#126e71;font-size:0.78em;font-weight:bold;text-transform:uppercase");
    }
    if (element.classList.contains("fm-task")) { element.setAttribute("style", "list-style:none"); }
  }
  // AppKit's HTML pasteboard type needs an explicit charset. Without it,
  // TextEdit treats the UTF-8 bytes as Latin-1 when it imports rich text.
  return `<!doctype html><html><head><meta charset="utf-8"></head><body>${main.innerHTML}</body></html>`;
}

/** Supply readable plain text when a destination cannot accept HTML. */
export function formattedClipboardText(fragment: string): string {
  const document = new DOMParser().parseFromString(`<main>${fragment}</main>`, "text/html");
  const main = document.querySelector("main");
  if (!main) { throw new Error("Formatted copy could not prepare the document"); }
  /** Keep block and list boundaries in document order without exposing markup. */
  const visit = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) { return node.textContent ?? ""; }
    if (!(node instanceof Element)) { return ""; }
    if (node.tagName === "IMG") { return node.getAttribute("alt") ?? ""; }
    if (node.tagName === "INPUT" && node.getAttribute("type") === "checkbox") { return node.hasAttribute("checked") ? "☑" : "☐"; }
    if (node.tagName === "BR") { return "\n"; }
    const content = Array.from(node.childNodes, visit).join("");
    if (node.classList.contains("fm-code-language")) { return `${content.trim()}\n`; }
    if (node.tagName === "LI") { return `• ${content.trim()}\n`; }
    if (node.tagName === "TD" || node.tagName === "TH") { return `${content.trim()}\t`; }
    if (["P", "H1", "H2", "H3", "H4", "H5", "H6", "PRE", "BLOCKQUOTE", "FOOTER", "TR", "HR"].includes(node.tagName)) { return `${content.trim()}\n`; }
    return content;
  };
  return visit(main).trim();
}
