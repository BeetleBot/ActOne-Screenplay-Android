import { afterEach, describe, expect, it, vi } from "vitest";
import { trackViewport } from "./viewport";
import * as files from "./files";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("viewport sizing", () => {
  it("keeps the native dock bound to its actual frame after keyboard resizing", () => {
    vi.spyOn(files, "isNative").mockReturnValue(true);
    const viewport = Object.assign(new EventTarget(), { height: 350 });
    vi.stubGlobal("visualViewport", viewport);
    const stop = trackViewport(vi.fn());
    expect(document.documentElement.style.getPropertyValue("--app-height")).toBe("100%");
    viewport.height = 800;
    viewport.dispatchEvent(new Event("resize"));
    expect(document.documentElement.style.getPropertyValue("--app-height")).toBe("100%");
    stop();
  });

  it("updates the browser layout when the keyboard opens and closes", () => {
    vi.spyOn(files, "isNative").mockReturnValue(false);
    const viewport = Object.assign(new EventTarget(), { height: 800 });
    vi.stubGlobal("visualViewport", viewport);
    const keyboard = vi.fn();
    const stop = trackViewport(keyboard);
    viewport.height = 350;
    viewport.dispatchEvent(new Event("resize"));
    expect(document.documentElement.style.getPropertyValue("--app-height")).toBe("350px");
    expect(keyboard).toHaveBeenLastCalledWith(true);
    viewport.height = 800;
    viewport.dispatchEvent(new Event("resize"));
    expect(document.documentElement.style.getPropertyValue("--app-height")).toBe("800px");
    expect(keyboard).toHaveBeenLastCalledWith(false);
    stop();
    expect(document.documentElement.style.getPropertyValue("--app-height")).toBe("");
  });
});
