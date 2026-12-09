import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PdfPreview } from "./PdfPreview";

const engine = vi.hoisted(() => ({
  getDocument: vi.fn(),
  getPage: vi.fn(),
  render: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  getDocument: engine.getDocument,
  GlobalWorkerOptions: {},
}));

it("renders continuous pages, supports pinch zoom, rail scrubbing, and Android Back", async () => {
  vi.useFakeTimers();
  const bytes = new Uint8Array([1, 2, 3]);
  const onClose = vi.fn();
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const testGlobal = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  testGlobal.IS_REACT_ACT_ENVIRONMENT = true;
  const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
  const height = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
  const scrollHeight = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(800);
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("IntersectionObserver", class {
    private readonly callback: IntersectionObserverCallback;
    constructor(callback: IntersectionObserverCallback) { this.callback = callback; }
    observe() {
      this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    disconnect() {}
  });
  engine.destroy.mockResolvedValue(undefined);
  engine.render.mockImplementation(() => ({ promise: Promise.resolve(), cancel: vi.fn() }));
  engine.getPage.mockImplementation(async () => ({
    getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
    render: engine.render,
  }));
  engine.getDocument.mockImplementation(() => ({
    promise: Promise.resolve({ numPages: 2, getPage: engine.getPage }),
    destroy: engine.destroy,
  }));

  try {
    await act(async () => root.render(<PdfPreview bytes={bytes} onClose={onClose} />));
    expect(engine.getDocument).toHaveBeenCalledWith(expect.objectContaining({ data: bytes }));
    await act(async () => vi.advanceTimersByTimeAsync(120));
    expect(engine.getPage).toHaveBeenCalledWith(1);
    expect(engine.getPage).toHaveBeenCalledWith(2);
    expect(engine.render).toHaveBeenCalledTimes(2);
    expect([...host.querySelectorAll(".pdf-preview-paper")].map((page) => page.getAttribute("aria-label")))
      .toEqual(["PDF page 1", "PDF page 2"]);
    expect(host.querySelector(".action-dock, button")).toBeNull();

    const scroll = host.querySelector<HTMLElement>(".pdf-preview-scroll")!;
    const rail = host.querySelector<HTMLInputElement>(".pdf-preview-rail")!;
    expect(rail.max).toBe("400");
    await act(async () => {
      scroll.scrollTop = 100;
      scroll.dispatchEvent(new Event("scroll"));
    });
    expect(rail.value).toBe("100");
    expect(rail.getAttribute("aria-valuetext")).toBe("25%");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(rail, "300");
      rail.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(scroll.scrollTop).toBe(300);
    expect(rail.getAttribute("aria-valuetext")).toBe("75%");
    const stack = host.querySelector<HTMLElement>(".pdf-preview-stack");
    expect(stack?.style.width).toBe("276px");
    function pinch(type: string, right: number, cancelable = true) {
      const event = new Event(type, { cancelable });
      Object.defineProperty(event, "touches", { value: [
        { clientX: 0, clientY: 100 }, { clientX: right, clientY: 100 },
      ] });
      scroll?.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(cancelable);
    }
    await act(async () => {
      pinch("touchstart", 100);
      pinch("touchmove", 200);
    });
    expect(stack?.style.width).toBe("552px");
    await act(async () => pinch("touchmove", 300, false));
    expect(stack?.style.width).toBe("552px");
    expect(engine.render).toHaveBeenCalledTimes(2);
    await act(async () => vi.advanceTimersByTimeAsync(120));
    expect(engine.render).toHaveBeenCalledTimes(4);

    const back = new Event("actone:back-pressed", { cancelable: true });
    window.dispatchEvent(back);
    expect(back.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    width.mockRestore();
    height.mockRestore();
    scrollHeight.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    host.remove();
    delete testGlobal.IS_REACT_ACT_ENVIRONMENT;
  }
  expect(engine.destroy).toHaveBeenCalledOnce();
});
