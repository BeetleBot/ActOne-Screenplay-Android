import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { PdfSelectField } from "./PdfSelectField";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("PdfSelectField", () => {
  it("shows choices in the page and reports the selected value", async () => {
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <PdfSelectField
          id="scene-mode"
          label="Scene numbers"
          value="off"
          options={[
            { value: "off", label: "No scene numbers" },
            { value: "mirror", label: "Both sides" },
          ]}
          onChange={onChange}
        />,
      );
    });

    const trigger = host.querySelector(".pdf-select-trigger") as HTMLButtonElement;
    await act(async () => { trigger.click(); });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelectorAll('[role="option"]')).toHaveLength(2);

    const option = Array.from(host.querySelectorAll('[role="option"]'))
      .find((element) => element.textContent?.includes("Both sides")) as HTMLButtonElement;
    await act(async () => { option.click(); });
    expect(onChange).toHaveBeenCalledWith("mirror");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    await act(async () => { root.unmount(); });
    host.remove();
  });
});
