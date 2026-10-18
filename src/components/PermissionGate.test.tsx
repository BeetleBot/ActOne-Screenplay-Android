import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { PermissionGate } from "./PermissionGate";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("PermissionGate component", () => {
  it("renders storage permission explanation and triggers onRequest when clicked", async () => {
    const onRequest = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<PermissionGate onRequest={onRequest} busy={false} />);
    });

    expect(container.textContent?.toLowerCase()).toContain("storage access required");
    expect(container.textContent?.toLowerCase()).toContain("grant");

    const button = container.querySelector("button") as HTMLButtonElement | null;
    expect(button).toBeDefined();

    await act(async () => {
      button?.click();
    });
    expect(onRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("disables button when busy is true", async () => {
    const onRequest = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<PermissionGate onRequest={onRequest} busy={true} />);
    });

    const button = container.querySelector("button") as HTMLButtonElement | null;
    expect(button?.disabled).toBe(true);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
