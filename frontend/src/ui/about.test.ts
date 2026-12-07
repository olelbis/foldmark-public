// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AboutPanel } from "./about";

let root: HTMLDivElement;
let about: AboutPanel;
let reduce = false;
const modalDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
const closeDescriptor = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");

beforeEach(() => {
  root = document.createElement("div"); document.body.append(root);
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function(this: HTMLDialogElement) { this.open = true; this.querySelector<HTMLElement>("button")!.focus(); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value: function(this: HTMLDialogElement) { this.open = false; this.dispatchEvent(new Event("close")); } });
  vi.stubGlobal("matchMedia", () => ({ matches: reduce }));
  reduce = false; about = new AboutPanel(root);
});
afterEach(() => {
  about?.destroy(); root.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  for (const [name, descriptor] of [["showModal", modalDescriptor], ["close", closeDescriptor]] as const) {
    if (descriptor) { Object.defineProperty(HTMLDialogElement.prototype, name, descriptor); }
    else { Reflect.deleteProperty(HTMLDialogElement.prototype, name); }
  }
});

it("keeps build text inert, reveals a finite celebration after three activations and restores focus", () => {
  const origin = document.createElement("button"); root.prepend(origin); origin.focus();
  about.show('<img src=x onerror="alert(1)">'); about.show("correct build");
  expect(root.querySelector(".about-build")!.textContent).toBe("correct build");
  expect(root.querySelector(".about-build img")).toBeNull();
  const kori = root.querySelector<HTMLButtonElement>(".about-kori")!;
  kori.click(); kori.click(); expect(kori.classList.contains("kori-celebrate")).toBe(false);
  kori.click(); expect(kori.classList.contains("kori-celebrate")).toBe(true);
  expect(root.querySelector(".about-secret")!.textContent).toContain("Kori says");
  kori.dispatchEvent(new Event("animationend")); expect(kori.classList.contains("kori-celebrate")).toBe(false);
  root.querySelector<HTMLButtonElement>("[data-about-close]")!.click(); expect(document.activeElement).toBe(origin);
  about.show("another build"); expect(root.querySelector(".about-secret")!.textContent).toBe("");
});

it("resets a slow sequence and respects reduced motion without hiding the secret", () => {
  let now = 1000; vi.spyOn(Date, "now").mockImplementation(() => now);
  about.show("build"); const kori = root.querySelector<HTMLButtonElement>(".about-kori")!;
  kori.click(); kori.click(); now += 2000; kori.click();
  expect(root.querySelector(".about-secret")!.textContent).toBe("");
  reduce = true; kori.click(); kori.click();
  expect(root.querySelector(".about-secret")!.textContent).toContain("Kori says");
  expect(kori.classList.contains("kori-celebrate")).toBe(false);
  root.querySelector(".about-build")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  about.close(); about.close();
});
