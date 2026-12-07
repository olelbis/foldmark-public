// SPDX-License-Identifier: GPL-3.0-only
/** Own a local modal About panel; Kori's secret never touches document state or preferences. */
export class AboutPanel {
  private readonly dialog: HTMLDialogElement;
  private readonly mascot: HTMLButtonElement;
  private previous?: HTMLElement;
  private clicks = 0;
  private lastClick = 0;

  /** Mount trusted static identity text and the existing brand image once per workspace. */
  constructor(root: HTMLElement) {
    this.dialog = document.createElement("dialog");
    this.dialog.className = "about-panel";
    this.dialog.setAttribute("aria-labelledby", "about-title");
    this.dialog.innerHTML = `<button type="button" class="about-kori" aria-label="Kori"><img src="./brand/app-icon.png" width="112" height="112" alt=""></button><h2 id="about-title">Foldmark</h2><p>Write naturally. Keep Markdown.</p><p class="about-build"></p><p>Co-created by olelbis and duckbreast</p><p class="about-secret" aria-live="polite"></p><button type="button" class="primary" data-about-close>Close</button>`;
    root.append(this.dialog);
    this.mascot = this.dialog.querySelector<HTMLButtonElement>(".about-kori")!;
    this.dialog.addEventListener("click", this.onClick);
    this.dialog.addEventListener("close", this.onClose);
    this.mascot.addEventListener("animationend", this.onAnimationEnd);
  }

  /** Present host-supplied version text as plain text, preserving the current editor focus. */
  show(identifier: string): void {
    this.dialog.querySelector<HTMLElement>(".about-build")!.textContent = identifier;
    if (this.dialog.open) { return; }
    this.previous = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.clicks = 0;
    this.lastClick = 0;
    this.dialog.querySelector<HTMLElement>(".about-secret")!.textContent = "";
    this.dialog.showModal();
  }

  /** Close About before a native file command changes the workspace behind it. */
  close(): void {
    if (this.dialog.open) { this.dialog.close(); }
  }

  /** Release modal listeners and remove only the panel owned by this workspace. */
  destroy(): void {
    this.close();
    this.dialog.removeEventListener("click", this.onClick);
    this.dialog.removeEventListener("close", this.onClose);
    this.mascot.removeEventListener("animationend", this.onAnimationEnd);
    this.dialog.remove();
  }

  /** Three deliberate activations within a short sequence reveal one small, silent celebration. */
  private readonly onClick = (event: MouseEvent): void => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (button?.hasAttribute("data-about-close")) { this.close(); return; }
    if (button !== this.mascot) { return; }
    const now = Date.now();
    this.clicks = now - this.lastClick > 1800 ? 1 : this.clicks + 1;
    this.lastClick = now;
    if (this.clicks !== 3) { return; }
    this.clicks = 0;
    this.dialog.querySelector<HTMLElement>(".about-secret")!.textContent = "Kori says: make a little room for play.";
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.mascot.classList.remove("kori-celebrate");
      void this.mascot.offsetWidth;
      this.mascot.classList.add("kori-celebrate");
    }
  };

  /** Keep each celebration finite and replayable, with no timer or background activity. */
  private readonly onAnimationEnd = (): void => { this.mascot.classList.remove("kori-celebrate"); };

  /** Native Escape and the Close button both restore focus without rewriting the document. */
  private readonly onClose = (): void => {
    this.mascot.classList.remove("kori-celebrate");
    if (this.previous?.isConnected && !this.previous.matches(":disabled")) { this.previous.focus(); }
  };
}
