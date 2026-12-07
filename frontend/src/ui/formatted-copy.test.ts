// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { formattedClipboardHtml, formattedClipboardText } from "./formatted-copy";

describe("formatted clipboard", () => {
  const fragment = '<h1>Runbook</h1><blockquote><p>Check <strong>status</strong>.</p></blockquote><table><thead><tr><th>Step</th></tr></thead><tbody><tr><td>Start</td></tr></tbody></table><span class="fm-code-language">go</span><pre><code>fmt.Println("ok")</code></pre><footer>Generated from runbook.md</footer>';

  it("puts portable styles on the safe rendered fragment", () => {
    const html = formattedClipboardHtml(fragment);
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain('style="border-left:3px solid #74bab5');
    expect(html).toContain('style="font-size:2em;font-weight:700');
    expect(html).toContain('style="border:1px solid #a7bbb9');
    expect(html).toContain('font-family:ui-monospace');
    expect(html).toMatch(/<\/table><span class="fm-code-language"/);
    expect(html).toContain('<pre style="background:#e4eeeb');
    expect(html).toContain("Generated from runbook.md");
    expect(html).not.toContain("<style>");
  });

  it("keeps task state as text that survives rich-text destinations", () => {
    const html = formattedClipboardHtml('<ul><li class="fm-task"><p><input type="checkbox" disabled checked> Done</p></li><li class="fm-task"><p><input type="checkbox" disabled> Next</p></li></ul>');
    expect(html).toContain("<span>☑</span> Done");
    expect(html).toContain("<span>☐</span> Next");
    expect(html).not.toContain("<input");
  });

  it("keeps multiline code literal and separate from a preceding data table", () => {
    const html = formattedClipboardHtml('<table><tr><td>Ready</td></tr></table><span class="fm-code-language">go</span><pre><code>first()\n**second**</code></pre>');
    expect(html).toMatch(/<\/table><span class="fm-code-language"/);
    expect(html).toContain('first()\n**second**');
    expect(html).not.toContain('<strong>second</strong>');
  });

  it("does not shade inline code like a fenced block", () => {
    const html = formattedClipboardHtml('<p>Use <code>go test</code> now.</p>');
    expect(html).toContain('<code style="font-family:ui-monospace,monospace">go test</code>');
    expect(html).not.toContain('background-color:#e4eeeb');
  });

  it("includes visible content and provenance in the plain-text fallback", () => {
    const plain = formattedClipboardText(fragment);
    expect(plain).toContain("Runbook\nCheck status.");
    expect(plain).toContain("Step\nStart");
    expect(plain).toContain("fmt.Println");
    expect(plain).toContain("Generated from runbook.md");
    expect(plain).not.toContain("<strong>");
  });

});
