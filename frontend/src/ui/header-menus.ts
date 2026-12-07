// SPDX-License-Identifier: GPL-3.0-only
/** Coordinate the two presentation-only header menus without owning file commands or editor state. */
export class HeaderMenus {
  private active?: HTMLButtonElement;

  /** Mount delegated controls; the workspace owns command routing and focus after the header. */
  constructor(private readonly root: HTMLElement, private readonly beforeOpen: () => void, private readonly focusAfter: () => void) {
    root.addEventListener("mousedown", this.onMouseDown);
    root.addEventListener("click", this.onClick);
    root.addEventListener("keydown", this.onKeydown);
    root.addEventListener("focusout", this.onFocusout);
    document.addEventListener("click", this.onOutsideClick);
  }

  /** Hide the active menu and optionally return to its still-enabled trigger. */
  close(restoreFocus = false): void {
    const trigger = this.active;
    if (!trigger) { return; }
    this.panel(trigger).hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    this.active = undefined;
    if (restoreFocus && !trigger.disabled) { trigger.focus(); }
  }

  /** Release only this component's listeners when its workspace is destroyed. */
  destroy(): void {
    this.close();
    this.root.removeEventListener("mousedown", this.onMouseDown);
    this.root.removeEventListener("click", this.onClick);
    this.root.removeEventListener("keydown", this.onKeydown);
    this.root.removeEventListener("focusout", this.onFocusout);
    document.removeEventListener("click", this.onOutsideClick);
  }

  /** Resolve the trusted shell's panel identifier, never a document-provided selector. */
  private panel(trigger: HTMLButtonElement): HTMLElement {
    return this.root.querySelector<HTMLElement>(`#${trigger.getAttribute("aria-controls")}`)!;
  }

  /** Only rendered, enabled actions participate in keyboard navigation. */
  private items(trigger: HTMLButtonElement): HTMLButtonElement[] {
    return [...this.panel(trigger).querySelectorAll<HTMLButtonElement>("button:not(:disabled):not([hidden])")];
  }

  /** Open one menu, close other popovers and focus its first or last available action. */
  private open(trigger: HTMLButtonElement, last = false): void {
    if (trigger.disabled || trigger.closest("[hidden]")) { return; }
    this.beforeOpen();
    this.close();
    this.active = trigger;
    this.panel(trigger).hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const items = this.items(trigger);
    (last ? items.at(-1) : items[0])?.focus();
  }

  /** WebKit blurs buttons on mouse down; keep the menu alive until its item click routes. */
  private readonly onMouseDown = (event: MouseEvent): void => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    if (event.button === 0 && button && !button.disabled && this.active && this.panel(this.active).contains(button)) {
      event.preventDefault();
    }
  };

  /** Menu triggers stay local; item clicks continue to the workspace's existing command delegate. */
  private readonly onClick = (event: MouseEvent): void => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    if (!button) { return; }
    if (button.hasAttribute("data-header-menu")) {
      event.stopPropagation();
      if (this.active === button) { this.close(true); } else { this.open(button); }
    } else { this.close(); }
  };

  /** Support arrows/Home/End, Escape and explicit Tab exits without changing editor selection. */
  private readonly onKeydown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) { return; }
    if (target.hasAttribute("data-header-menu") && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault(); this.open(target, event.key === "ArrowUp"); return;
    }
    const trigger = this.active;
    if (!trigger || !this.panel(trigger).contains(target)) { return; }
    if (event.key === "Escape") { event.preventDefault(); this.close(true); return; }
    if (event.key === "Tab") {
      event.preventDefault(); this.close();
      if (event.shiftKey) { trigger.focus(); }
      else {
        const controls = [...this.root.querySelectorAll<HTMLButtonElement>(":scope > button, :scope > .header-menu-control > button")].filter(button => !button.disabled && !button.closest("[hidden]"));
        const next = controls[controls.indexOf(trigger) + 1];
        if (next) { next.focus(); } else { this.focusAfter(); }
      }
      return;
    }
    const items = this.items(trigger);
    const index = items.indexOf(target);
    const next = event.key === "ArrowDown" ? (index + 1) % items.length : event.key === "ArrowUp" ? (index + items.length - 1) % items.length : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
    if (next >= 0) { event.preventDefault(); items[next]?.focus(); }
  };

  /** Closing on outside focus preserves normal Tab/mouse navigation without pulling focus back. */
  private readonly onFocusout = (event: FocusEvent): void => {
    if (!(event.relatedTarget instanceof Node) || !this.root.contains(event.relatedTarget)) { this.close(); }
  };

  /** Keep only one visible menu when another part of the document is clicked. */
  private readonly onOutsideClick = (event: MouseEvent): void => {
    if (!(event.target instanceof Node) || !this.root.contains(event.target)) { this.close(); }
  };
}
