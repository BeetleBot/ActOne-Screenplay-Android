import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { initPreventZoom } from "./preventZoom";

describe("initPreventZoom", () => {
  let cleanup: () => void;

  beforeEach(() => {
    cleanup = initPreventZoom();
  });

  afterEach(() => {
    cleanup();
  });

  it("prevents default on multi-touch touchstart", () => {
    const event = new TouchEvent("touchstart", {
      touches: [
        { clientX: 10, clientY: 10 } as Touch,
        { clientX: 20, clientY: 20 } as Touch,
      ],
      cancelable: true,
    });

    const preventSpy = vi.spyOn(event, "preventDefault");
    document.dispatchEvent(event);
    expect(preventSpy).toHaveBeenCalled();
  });

  it("does not prevent default on single-touch touchstart", () => {
    const event = new TouchEvent("touchstart", {
      touches: [{ clientX: 10, clientY: 10 } as Touch],
      cancelable: true,
    });

    const preventSpy = vi.spyOn(event, "preventDefault");
    document.dispatchEvent(event);
    expect(preventSpy).not.toHaveBeenCalled();
  });

  it("prevents default on Ctrl + Wheel zoom", () => {
    const event = new WheelEvent("wheel", {
      ctrlKey: true,
      cancelable: true,
    });

    const preventSpy = vi.spyOn(event, "preventDefault");
    document.dispatchEvent(event);
    expect(preventSpy).toHaveBeenCalled();
  });
});
