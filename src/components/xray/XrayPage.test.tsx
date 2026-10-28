import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newProject, updateProjectText } from "../../document/project";
import { XrayPage } from "./XrayPage";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();

const mounts: Array<() => Promise<void>> = [];

async function renderXray() {
  const source = "INT. ROOM - DAY\n\nALICE\nHello there.\n\nBOB\nHello Alice.\n\nEXT. PARK - NIGHT\n\nALICE\nGood night.";
  const project = updateProjectText(newProject("Draft"), source, 0);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const onNavigate = vi.fn();
  const onClose = vi.fn();
  const onSaveProfile = vi.fn();
  await act(async () => root.render(<XrayPage title="Draft.fountain" source={source} project={project} onClose={onClose} onNavigate={onNavigate} onSaveProfile={onSaveProfile} />));
  mounts.push(async () => { await act(async () => root.unmount()); container.remove(); });
  const click = async (label: string) => {
    const button = Array.from(container.querySelectorAll<HTMLButtonElement>("button"))
      .find((item) => item.getAttribute("aria-label") === label || item.textContent?.trim() === label);
    expect(button, label).toBeDefined();
    await act(async () => button!.click());
  };
  return { container, click, onNavigate, onClose, onSaveProfile };
}

afterEach(async () => { for (const cleanup of mounts.splice(0)) await cleanup(); });

describe("mobile X-Ray layout", () => {
  it("uses four analysis sections in the shared dock and has no scene-list tab", async () => {
    const page = await renderXray();
    expect(page.container.querySelector('[aria-label="X-Ray action dock"]')).toBeTruthy();
    expect(page.container.querySelector('button[aria-label="Scenes"]')).toBeNull();
    expect(page.container.querySelectorAll(".xray-stat")).toHaveLength(4);
    expect(page.container.querySelectorAll(".xray-card").length).toBeGreaterThan(1);
  });

  it("shows readable cast rows and opens profiles from the Cast dock tab", async () => {
    const page = await renderXray();
    await page.click("Cast");
    expect(page.container.textContent).toContain("Dialogue by character");
    expect(page.container.querySelector(".xray-character-list")).toBeTruthy();
    expect(page.container.querySelector(".xray-connection-list")).toBeTruthy();
    expect(page.container.textContent).not.toContain("Cast across the story");
    await page.click("Edit ALICE profile");
    expect(page.container.querySelector('[aria-label="Character profile actions"]')).toBeTruthy();
  });

  it("keeps search inside the dock and filters cast rows", async () => {
    const page = await renderXray();
    await page.click("Cast");
    await page.click("Search cast");
    const input = page.container.querySelector<HTMLInputElement>('[aria-label="Search cast"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => { setter.call(input, "BOB"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(page.container.querySelectorAll(".xray-character")).toHaveLength(1);
    expect(page.container.querySelector(".xray-character")?.textContent).toContain("BOB");
  });

  it("opens the editor at the first shared scene from a compact pairing row", async () => {
    const page = await renderXray();
    await page.click("Cast");
    const pairing = Array.from(page.container.querySelectorAll<HTMLButtonElement>(".xray-connection-list button"))[0];
    expect(pairing).toBeDefined();
    await act(async () => pairing!.click());
    expect(page.onNavigate).toHaveBeenCalledWith(0);
    expect(page.onClose).not.toHaveBeenCalled();
  });
});
