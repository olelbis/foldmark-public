// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { renderMarkdownHtml, safeImagePath } from "./html";

const metadata = { filename: "notes.md", version: "0.0.2-alpha.1", date: "2026-10-28" };

describe("safe Markdown HTML renderer", () => {
  it.each([
    ["    first();\n    second();", "first();\nsecond();"],
    ["    first();\n\n    second();", "first();\n\nsecond();"],
    ["    first();\n    second();\n\n", "first();\nsecond();"],
    ["    <tag>&\n    second();", "&lt;tag&gt;&amp;\nsecond();"],
    ["```js\nfirst();\nsecond();\n```", "first();\nsecond();"],
    ["```\nfirst();\n\nsecond();\n```", "first();\n\nsecond();"],
    ["```\nfirst();\n\n```", "first();\n"],
  ])("preserves code lines in rich output: %s", async (markdown, expected) => {
    const result = await renderMarkdownHtml(markdown, metadata);
    expect(result.html).toContain(`<pre><code${markdown.startsWith("```js") ? ' class="language-js"' : ""}>${expected}</code></pre>`);
  });
  it("normalizes safe local image paths without accepting encoded traversal", () => {
    expect(safeImagePath("./images/my pic.png")).toBe("images/my pic.png");
    expect(safeImagePath("images/my%20pic.png")).toBe("images/my pic.png");
    expect(safeImagePath("images/%2e%2e/secret.png")).toBeNull();
    expect(safeImagePath("images%2fsecret.png")).toBeNull();
    expect(safeImagePath("images/%252e%252e/secret.png")).toBeNull();
  });
  it("renders headings, nested lists, tasks, emphasis, links and GFM tables", async () => {
    const markdown = "# A **strong** idea\n\n> A *quote*\n\n- first\n- [x] done\n  - nested\n\n1. step\n\n| Left | Right |\n| :--- | ---: |\n| a | b |\n\n[site](https://example.com) and ~~old~~\n";
    const result = await renderMarkdownHtml(markdown, metadata);
    expect(result.html).toContain("<h1>A <strong>strong</strong> idea</h1>");
    expect(result.html).toContain("<blockquote><p>A <em>quote</em></p></blockquote>");
    expect(result.html).toContain("<ul><li><p>first</p></li>");
    expect(result.html).toContain('<input type="checkbox" disabled checked>');
    expect(result.html).toContain('<li class="fm-task"><p><input type="checkbox" disabled checked>');
    expect(result.html).toContain("<ul><li><p>nested</p></li></ul>");
    expect(result.html).toContain("<ol><li><p>step</p></li></ol>");
    expect(result.html).toContain('<th style="text-align:left">Left</th>');
    expect(result.html).toContain('<td style="text-align:right">b</td>');
    expect(result.html).toContain('<a href="https://example.com">site</a>');
    expect(result.html).toContain("<del>old</del>");
    expect(result.warnings).toEqual([]);
  });

  it("escapes raw HTML, code, metadata and unsafe link destinations", async () => {
    const result = await renderMarkdownHtml("<script>alert(1)</script>\n\n[run](javascript:alert(1)) &amp; `</code><img src=x>`\n\n```js\n<img onerror=alert(1)>\n```", {
      filename: '<img src=x onerror="run()">.md', version: "<v>", date: "today",
    });
    expect(result.html).not.toContain("<script>");
    expect(result.html).not.toContain('href="javascript:');
    expect(result.html).not.toContain("<img onerror=");
    expect(result.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(result.html).toContain("<p>run &amp; <code>&lt;/code&gt;&lt;img src=x&gt;</code></p>");
    expect(result.html).toContain('<span class="fm-code-language">js</span>');
    expect(result.html).toContain('<pre><code class="language-js">&lt;img onerror=alert(1)&gt;</code></pre>');
    expect(result.html).toContain("Generated from &lt;img src=x onerror=&quot;run()&quot;&gt;.md");
    expect(result.warnings).toContain("Raw HTML kept as visible text");
    expect(result.warnings).toContain("Link not opened: run");
    const fragment = document.createElement("template");
    fragment.innerHTML = result.html;
    expect(fragment.content.querySelector("script, img, [onerror], [onclick]")).toBeNull();
  });

  it.each([
    "![Network diagram for the\nproduction cluster](images/net.png)\n",
    "![Diagram](\nimages/net.png)\n",
  ])("resolves wrapped local images consistently with Save As: %s", async (source) => {
    const requested: string[] = [];
    const result = await renderMarkdownHtml(source, metadata, async (path) => {
      requested.push(path);
      return { mediaType: "image/png", bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) };
    });
    expect(requested).toEqual(["images/net.png"]);
    expect(result.html).toContain('<img src="data:image/png;base64,iVBORw0KGgo="');
    expect(result.warnings).toEqual([]);
  });

  it("embeds trusted local raster bytes and leaves unsafe or missing images visible", async () => {
    const requested: string[] = [];
    const result = await renderMarkdownHtml("![diagram](images/chart.png) ![outside](../secret.png) ![missing](images/no.png)", metadata, async (path) => {
      requested.push(path);
      return path === "images/chart.png" ? { mediaType: "image/png", bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) } : null;
    });
    expect(requested).toEqual(["images/chart.png", "images/no.png"]);
    expect(result.html).toContain('<img src="data:image/png;base64,iVBORw0KGgo=" alt="diagram">');
    expect(result.html).toContain("[Image: outside]");
    expect(result.html).toContain("[Image: missing]");
    expect(result.warnings).toHaveLength(2);
  });

  it("resolves reference links and keeps unsupported constructs as visible text", async () => {
    const result = await renderMarkdownHtml("[Guide][docs]\n\n[docs]: https://example.com/read\n\n<div>inert</div>", metadata);
    expect(result.html).toContain('<a href="https://example.com/read">Guide</a>');
    expect(result.html).toContain("&lt;div&gt;inert&lt;/div&gt;");
    expect(result.html).not.toContain("[docs]:");
    expect(result.html).toContain("<footer>Generated from notes.md, 0.0.2-alpha.1/2026-10-28</footer>");
  });

  it("handles setext headings, closing heading marks, entities and line breaks", async () => {
    const result = await renderMarkdownHtml("Heading &copy;\n=======\n\n## Closed ##\n\nfirst  \nsecond", metadata);
    expect(result.html).toContain("<h1>Heading &copy;</h1>");
    expect(result.html).toContain("<h2>Closed</h2>");
    expect(result.html).toContain("<p>first<br>second</p>");
  });

  it("rejects disguised active links and keeps safe link attributes escaped", async () => {
    const result = await renderMarkdownHtml("[unsafe](java&#x73;cript:alert(1)) [safe *label*](https://example.com/?a=1&b=2)", metadata);
    expect(result.html).not.toContain('href="javascript:');
    expect(result.html).toContain("unsafe");
    expect(result.html).toContain('<a href="https://example.com/?a=1&amp;b=2">safe <em>label</em></a>');
  });

  it("does not embed encoded traversal paths, SVG or resolver failures", async () => {
    const requested: string[] = [];
    const result = await renderMarkdownHtml("![escape](%2e%2e/private.png) ![svg](vector.svg) ![fake](fake.png) ![error](broken.png)", metadata, async (path) => {
      requested.push(path);
      if (path === "broken.png") { throw new Error("unavailable"); }
      if (path === "fake.png") { return { mediaType: "image/png", bytes: new Uint8Array([1]) }; }
      return { mediaType: "image/svg+xml" as "image/png", bytes: new Uint8Array([1]) };
    });
    expect(requested).toEqual(["vector.svg", "fake.png", "broken.png"]);
    expect(result.html).not.toContain("data:image/svg+xml");
    expect(result.warnings).toHaveLength(4);
  });

  it("renders GFM bare web links without inventing an active scheme", async () => {
    const result = await renderMarkdownHtml("Visit www.example.com and https://example.org/guide.", metadata);
    expect(result.html).toContain('<a href="https://www.example.com">www.example.com</a>');
    expect(result.html).toContain('<a href="https://example.org/guide">https://example.org/guide</a>');
  });

  it.each(["reader@example.com", "Reader+Ops@Example.COM", "o'hara&ops@example.com"])("gives the angle email %s a mailto destination and unchanged label", async (address) => {
    const result = await renderMarkdownHtml(`<${address}>`, metadata);
    const fragment = document.createElement("template");
    fragment.innerHTML = result.html;
    const anchor = fragment.content.querySelector("a");
    expect(anchor?.getAttribute("href")).toBe(`mailto:${address}`);
    expect(anchor?.textContent).toBe(address);
    expect(result.warnings).toEqual([]);
  });

  it("retains explicit schemes and relative links without treating every at-sign as email", async () => {
    const result = await renderMarkdownHtml("<https://reader@example.com/path> <mailto:reader@example.com> [mail](mailto:reader@example.com) [relative](reader@example.com) reader@example.com", metadata);
    const fragment = document.createElement("template");
    fragment.innerHTML = result.html;
    expect(Array.from(fragment.content.querySelectorAll("a"), (anchor) => anchor.getAttribute("href"))).toEqual([
      "https://reader@example.com/path", "mailto:reader@example.com", "mailto:reader@example.com", "reader@example.com",
    ]);
    expect(fragment.content.querySelectorAll("a")).toHaveLength(4);
    expect(fragment.content.textContent).toContain(" reader@example.com");
    expect(result.warnings).toEqual([]);
  });

  it("keeps active and file schemes blocked beside a valid angle email", async () => {
    const result = await renderMarkdownHtml("<reader@example.com> <javascript:reader@example.com> <file:reader@example.com> [disguised](java&#x73;cript:reader@example.com)", metadata);
    const fragment = document.createElement("template");
    fragment.innerHTML = result.html;
    expect(Array.from(fragment.content.querySelectorAll("a"), (anchor) => anchor.getAttribute("href"))).toEqual(["mailto:reader@example.com"]);
    expect(result.warnings).toEqual(expect.arrayContaining(["Link not opened: javascript:reader@example.com", "Link not opened: file:reader@example.com", "Link not opened: disguised"]));
  });

  it.each(["\n", "\r\n", "\r"].flatMap((newline) => ["", "\ufeff"].map((bom) => ({ newline, bom }))))("renders the same parsed ranges for BOM=$bom and newline=$newline", async ({ newline, bom }) => {
    const canonical = "# Café 🦊\n\n**Bold** and [guide][docs]\n\n[docs]: https://example.com/read\n\n## Next\n\n- [x] Done\n";
    const input = bom + canonical.replace(/\n/g, newline);
    const expected = await renderMarkdownHtml(canonical, metadata);
    const result = await renderMarkdownHtml(input, metadata);
    expect(result).toEqual(expected);
    expect(result.html).toContain("<h1>Café 🦊</h1>");
    expect(result.html).toContain('<a href="https://example.com/read">guide</a>');
    expect(result.html).toContain("<h2>Next</h2>");
  });

  it("normalizes only the leading encoding marker and keeps interior BOM text inert", async () => {
    const result = await renderMarkdownHtml("\ufeff# Title\r\n\r\nKeep \ufeffinside and `<script>`.", metadata);
    expect(result.html).toContain("<h1>Title</h1>");
    expect(result.html).toContain("Keep \ufeffinside and <code>&lt;script&gt;</code>.");
    expect(result.html).not.toContain("<script>");
  });

  it("preserves the starting number of an ordered list", async () => {
    const result = await renderMarkdownHtml("3. third\n4. fourth", metadata);
    expect(result.html).toContain('<ol start="3"><li><p>third</p></li><li><p>fourth</p></li></ol>');
  });
});
