import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LineType } from "../../parser";
import { HOLD_TO_DRAG_MS, useHoldToDrag } from "./useHoldToDrag";
import type { OutlineItem } from "./navigatorModel";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const items: OutlineItem[] = [
  { index: 0, key: "a", line: { id: "a", text: "INT. A - DAY", type: LineType.heading, isOutlineElement: true } },
  { index: 2, key: "section", line: { id: "section", text: "# Act Two", type: LineType.section, sectionDepth: 1, isOutlineElement: true } },
  { index: 4, key: "b", line: { id: "b", text: "EXT. B - DAY", type: LineType.heading, isOutlineElement: true } },
];
const onMove = vi.fn();
const onExpand = vi.fn();
const onNavigate = vi.fn();
const onEscape = vi.fn();
const cleanups: (() => Promise<void>)[] = [];

function GestureHarness() {
  const listRef = useRef<HTMLDivElement>(null);
  const hold = useHoldToDrag({ items, listRef, lineCount: 6, version: "original", enabled: true, onMove, onExpand });
  return <div onKeyDown={onEscape}>
    <div ref={listRef} className="list" onClickCapture={(event) => { if (hold.suppressClick()) { event.preventDefault(); event.stopPropagation(); } }}>
      {items.map((item) => <div key={item.key} data-nav-line={item.index} data-nav-section={item.line.type === LineType.section ? "true" : undefined}
        onPointerDown={(event) => hold.onPointerDown(event, item)} onTouchStart={(event) => hold.onTouchStart(event, item)}>
        <button type="button" onClick={onNavigate}>{item.line.text}</button>
      </div>)}
    </div>
    <div data-nav-root>Outside all sections</div>
    {hold.drag && <div className="drag">{hold.drag.target?.placement ?? "none"}</div>}
  </div>;
}

function bounds(top: number, bottom: number) { return { left: 0, right: 400, top, bottom, width: 400, height: bottom - top, x: 0, y: top, toJSON: () => ({}) } as DOMRect; }
function pointer(type: string, x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: "pen" } });
  return event;
}
function touch(type: string, x: number, y: number) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "touches", { value: [{ identifier: 1, clientX: x, clientY: y }] });
  return event;
}
async function mountGesture() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(<GestureHarness />));
  const list = container.querySelector<HTMLElement>(".list")!;
  vi.spyOn(list, "getBoundingClientRect").mockReturnValue(bounds(80, 500));
  container.querySelectorAll<HTMLElement>("[data-nav-line]").forEach((row, index) => {
    vi.spyOn(row, "getBoundingClientRect").mockReturnValue(bounds(100 + index * 100, 148 + index * 100));
  });
  vi.spyOn(container.querySelector<HTMLElement>("[data-nav-root]")!, "getBoundingClientRect").mockReturnValue(bounds(510, 558));
  cleanups.push(async () => { await act(async () => root.unmount()); container.remove(); });
  return { container, first: container.querySelector<HTMLButtonElement>("button")! };
}

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); });
afterEach(async () => { for (const cleanup of cleanups.splice(0)) await cleanup(); vi.useRealTimers(); });

describe("hold-to-drag gesture", () => {
  it("keeps a quick tap as navigation and waits for a stationary hold", async () => {
    const page = await mountGesture();
    await act(async () => {
      page.first.dispatchEvent(pointer("pointerdown", 30, 120));
      vi.advanceTimersByTime(HOLD_TO_DRAG_MS - 1);
      document.dispatchEvent(pointer("pointerup", 30, 120));
      page.first.click();
    });
    expect(onNavigate).toHaveBeenCalledOnce();
    expect(onMove).not.toHaveBeenCalled();
    expect(page.container.querySelector(".drag")).toBeNull();
  });

  it("lets a touch scroll cancel a pending hold without blocking the browser gesture", async () => {
    const page = await mountGesture();
    const scrolling = touch("touchmove", 30, 150);
    await act(async () => {
      page.first.dispatchEvent(touch("touchstart", 30, 120));
      document.dispatchEvent(scrolling);
      vi.advanceTimersByTime(1000);
    });
    expect(scrolling.defaultPrevented).toBe(false);
    expect(page.container.querySelector(".drag")).toBeNull();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("holds then drags by touch, expands a section, commits on release, and suppresses the resulting click", async () => {
    const page = await mountGesture();
    await act(async () => { page.first.dispatchEvent(touch("touchstart", 30, 120)); vi.advanceTimersByTime(HOLD_TO_DRAG_MS); });
    expect(page.container.querySelector(".drag")).not.toBeNull();
    const moving = touch("touchmove", 30, 224);
    await act(async () => { document.dispatchEvent(moving); vi.advanceTimersByTime(500); });
    expect(moving.defaultPrevented).toBe(true);
    expect(page.container.querySelector(".drag")?.textContent).toBe("inside");
    expect(onExpand).toHaveBeenCalledWith("section");
    await act(async () => { document.dispatchEvent(touch("touchend", 30, 224)); page.first.click(); });
    expect(onMove).toHaveBeenCalledWith(items[0], { line: 2, placement: "inside" }, "original");
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("supports the root drop target and cancels a held drag on Escape without closing the page", async () => {
    const page = await mountGesture();
    await act(async () => { page.first.dispatchEvent(pointer("pointerdown", 30, 120)); vi.advanceTimersByTime(HOLD_TO_DRAG_MS); });
    await act(async () => document.dispatchEvent(pointer("pointermove", 30, 534)));
    expect(page.container.querySelector(".drag")?.textContent).toBe("root");
    await act(async () => page.first.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
    expect(page.container.querySelector(".drag")).toBeNull();
    expect(onEscape).not.toHaveBeenCalled();
    await act(async () => document.dispatchEvent(pointer("pointerup", 30, 534)));
    expect(onMove).not.toHaveBeenCalled();
  });
});
