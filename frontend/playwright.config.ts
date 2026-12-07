// SPDX-License-Identifier: GPL-3.0-only
import { defineConfig } from "@playwright/test";

// Browser smoke checks exercise the same production assets served by Go.
export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  retries: 0,
  use: { baseURL: "http://127.0.0.1:4174", trace: "retain-on-failure" },
  webServer: {
    command: "go run ./cmd/foldmark -addr 127.0.0.1:4174",
    cwd: "..",
    url: "http://127.0.0.1:4174/healthz",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
