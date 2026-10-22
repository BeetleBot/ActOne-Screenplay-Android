import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectField, selectMenuPosition } from "./SelectField";

// @ts-expect-error React testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => { for (const cleanup of cleanups.splice(0)) await cleanup(); });

async function mount() {
  const host = document.createElement("div");
  host.setAttribute("role", "dialog");
  document.body.append(host);
  const root = createRoot(host);
  const onChange = vi.fn();
  await act(async () => root.render(<><SelectField id="page-size" label="Page size" value="letter"
    options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={onChange} /><p>Following content</p></>));
  const field = host.querySelector<HTMLElement>(".select-field")!;
  field.getBoundingClientRect = () => new DOMRect(16, 100, 340, 72);
  const trigger = host.querySelector<HTMLButtonElement>(".select-field-trigger")!;
  cleanups.push(async () => { await act(async () => root.unmount()); host.remove(); });
  return { host, field, trigger, onChange };
}

describe("floating selects", () => {
  it("places choices outside document flow inside the page and reports selection", async () => {
    const page = await mount();
    const sibling = page.field.nextElementSibling;
    await act(async () => page.trigger.click());
    expect(page.trigger.getAttribute("aria-expanded")).toBe("true");
    const list = page.host.querySelector<HTMLElement>('[role="listbox"]')!;
    expect(list.parentElement).toBe(page.host);
    expect(page.field.contains(list)).toBe(false);
    expect(page.field.nextElementSibling).toBe(sibling);
    expect(list.style.top).toBe("178px");
    expect(list.style.width).toBe("340px");
    expect(page.host.querySelectorAll('[role="option"]')).toHaveLength(2);
    const option = page.host.querySelector<HTMLButtonElement>('[role="option"]')!;
    await act(async () => option.click());
    expect(page.onChange).toHaveBeenCalledWith("a4");
    expect(page.host.querySelector('[role="listbox"]')).toBeNull();
    expect(document.activeElement).toBe(page.trigger);
  });

  it("dismisses on outside touch and consumes Android Back before the page closes", async () => {
    const page = await mount();
    const pageBack = vi.fn();
    window.addEventListener("actone:back-pressed", pageBack);
    try {
      await act(async () => page.trigger.click());
      const back = new Event("actone:back-pressed", { cancelable: true });
      await act(async () => window.dispatchEvent(back));
      expect(back.defaultPrevented).toBe(true);
      expect(pageBack).not.toHaveBeenCalled();
      expect(page.host.querySelector('[role="listbox"]')).toBeNull();
      await act(async () => page.trigger.click());
      await act(async () => page.host.querySelector("p")!.dispatchEvent(new Event("pointerdown", { bubbles: true })));
      expect(page.trigger.getAttribute("aria-expanded")).toBe("false");
      expect(page.onChange).not.toHaveBeenCalled();
    } finally { window.removeEventListener("actone:back-pressed", pageBack); }
  });

  it("does not change the value when selecting the current option", async () => {
    const page = await mount();
    await act(async () => page.trigger.click());
    await act(async () => page.host.querySelector<HTMLButtonElement>('[aria-selected="true"]')!.click());
    expect(page.onChange).not.toHaveBeenCalled();
  });
});

describe("select viewport placement", () => {
  const viewport = { left: 0, top: 0, width: 400, height: 800 };
  it("opens above fields near the bottom and bounds long lists", () => {
    const menu = selectMenuPosition({ left: 16, top: 680, bottom: 752, width: 368 }, viewport, 30);
    expect(menu.above).toBe(true);
    expect(menu.top).toBe(354);
    expect(menu.maxHeight).toBe(320);
    expect(menu.width).toBe(368);
  });
  it("fits narrow, keyboard-reduced viewports with offsets", () => {
    const menu = selectMenuPosition({ left: 2, top: 220, bottom: 280, width: 500 }, { left: 0, top: 40, width: 320, height: 280 }, 20);
    expect(menu.left).toBe(12);
    expect(menu.width).toBe(296);
    expect(menu.top).toBeGreaterThanOrEqual(52);
    expect(menu.top + menu.maxHeight).toBeLessThanOrEqual(308);
  });
});
