import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { FloatingCommandButton } from "./FloatingCommandButton";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("FloatingCommandButton", () => {
  it("renders with command palette accessibility label and triggers onClick", async () => {
    const handleClick = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<FloatingCommandButton onClick={handleClick} />);
    });

    const button = container.querySelector(
      "button.floating-command-button"
    ) as HTMLButtonElement;
    expect(button).toBeDefined();
    expect(button.getAttribute("aria-label")).toBe("Open command palette");

    await act(async () => {
      button.click();
    });

    expect(handleClick).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
