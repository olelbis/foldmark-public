// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it, vi } from "vitest";
import { renderNativeMarkdownHtml, standaloneHtml } from "./native-html";

const png = "data:image/png;base64,iVBORw0KGgo=";
const metadata = { filename: "runbook.md", version: "v3", date: "2026-11-11" };

describe("native HTML image access", () => {
  it("wraps safe content in an offline standalone page with an escaped filename", async () => {
    const rendered = await renderNativeMarkdownHtml("# Café 🦊\n\n**Bold** and [guide](https://example.com)\n\n| A | B |\n| - | - |\n| 一 | اثنان |", metadata, { ResolveImage: vi.fn(async () => "") });
    const page = standaloneHtml('runbook<&".md', rendered.html);
    expect(page).toMatch(/^<!doctype html>/);
    expect(page).toContain("<title>runbook&lt;&amp;&quot;.md</title>");
    expect(page).toContain("default-src 'none'");
    expect(page).toContain("<strong>Bold</strong>");
    expect(page).toContain("<table>");
    expect(page).toContain("Generated from runbook.md, v3/2026-11-11");
    expect(page).not.toContain("<script");
  });
  it("embeds a trusted document image while warning about missing and blocked ones", async () => {
    const source = "# Café 🦊\n\n![Kori](./images/kori%20face.png) ![gone](images/gone.png) ![outside](../secret.png)\n\n<script>run()</script>";
    const bridge = { ResolveImage: vi.fn(async (path: string) => path === "images/kori face.png" ? png : "") };
    const result = await renderNativeMarkdownHtml(source, metadata, bridge);
    expect(bridge.ResolveImage.mock.calls.map(([path]) => path)).toEqual(["images/kori face.png", "images/gone.png"]);
    expect(result.html).toContain(`<img src="${png}" alt="Kori">`);
    expect(result.html).toContain("[Image: gone]");
    expect(result.html).toContain("[Image: outside]");
    expect(result.html).toContain("Generated from runbook.md, v3/2026-11-11");
    expect(result.html).not.toContain("<script>");
    expect(result.warnings).toContain("Image not embedded: gone");
    expect(result.warnings).toContain("Image not embedded: outside");
    expect(source).toContain("![Kori](./images/kori%20face.png)");
  });

  it("keeps malformed, active and failed native responses as visible placeholders", async () => {
    const bridge = { ResolveImage: vi.fn(async (path: string) => {
      if (path === "images/active.svg") { return "data:image/svg+xml;base64,PHN2Zz4="; }
      if (path === "images/broken.png") { return "data:image/png;base64,AAAA"; }
      throw new Error("image unavailable");
    }) };
    const result = await renderNativeMarkdownHtml("![active](images/active.svg) ![broken](images/broken.png) ![error](images/error.png)", metadata, bridge);
    expect(result.html).not.toContain("<img ");
    expect(result.html).toContain("[Image: active]");
    expect(result.html).toContain("[Image: broken]");
    expect(result.html).toContain("[Image: error]");
    expect(result.warnings).toHaveLength(3);
  });
});
