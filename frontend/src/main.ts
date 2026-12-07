// SPDX-License-Identifier: GPL-3.0-only
import { Workspace } from "./ui/workspace";
import { connectDesktop } from "./ui/desktop";
import { browserPorts } from "./ui/browser";
import "./styles.css";

/** Fail visibly if the trusted host document is missing its mount point. */
const root = document.querySelector<HTMLElement>("#app");
if (!root) {
  throw new Error("Missing application root");
}

/** Mount the shared editor; only the native adapter enables chooser-bound disk operations. */
export const workspace = new Workspace(root, browserPorts);


// The embedded Wails bridge is present only inside the native shell.
void connectDesktop(workspace, window.go?.desktop?.Shell).catch((error: unknown) => {
  const notice = document.querySelector<HTMLElement>(".notice")!;
  notice.hidden = false;
  notice.textContent = error instanceof Error ? error.message : "Desktop startup failed";
});
