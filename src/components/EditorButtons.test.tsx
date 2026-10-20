import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { EditorButtons } from "./EditorButtons";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("EditorButtons", () => {
  it("renders back and settings buttons and handles clicks", async () => {
    const handleBack = vi.fn();
    const handleSettings = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorButtons onBack={handleBack} onOpenSettings={handleSettings} />
      );
    });

    const backButton = container.querySelector(
      'button[aria-label="Back to Welcome Screen"]'
    ) as HTMLButtonElement;
    const settingsButton = container.querySelector(
      'button[aria-label="Quick Settings"]'
    ) as HTMLButtonElement;

    expect(backButton).toBeDefined();
    expect(settingsButton).toBeDefined();

    await act(async () => {
      backButton.click();
      settingsButton.click();
    });

    expect(handleBack).toHaveBeenCalledTimes(1);
    expect(handleSettings).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
