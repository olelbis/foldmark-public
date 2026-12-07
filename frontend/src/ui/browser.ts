// SPDX-License-Identifier: GPL-3.0-only
/** Browser capabilities are injected so document behavior can be tested without dialogs. */
export interface WorkspacePorts {
  read(file: File): Promise<Uint8Array>;
  download(name: string, source: string): void;
  confirmDiscard(): boolean;
}

/** Keep file reads on-device and export a new download rather than overwriting a file. */
export const browserPorts: WorkspacePorts = {
  /** Read a user-selected file as bytes so UTF-8 errors can be detected explicitly. */
  async read(file) {
    return new Uint8Array(await file.arrayBuffer());
  },
  /** Trigger a local download and release its temporary object URL afterward. */
  download(name, source) {
    const url = URL.createObjectURL(new Blob([source], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  /** Protect the current buffer when replacing it with another document. */
  confirmDiscard() {
    return window.confirm("Discard the current edits and open another document?");
  },
};
