import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { NewDocumentDialog } from "./NewDocumentDialog";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("NewDocumentDialog", () => {
  it("renders document name input and document type options with prose disabled", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <NewDocumentDialog
          open={true}
          onClose={() => {}}
          onSubmit={() => {}}
        />
      );
    });

    expect(document.body.textContent).toContain("New Document");
    expect(document.body.textContent).toContain("Screenplay (.fountain)");
    expect(document.body.textContent).toContain("Prose (.md) — Coming soon");

    const radios = document.body.querySelectorAll('input[type="radio"]');
    expect(radios).toHaveLength(2);
    // Screenplay is enabled, Prose is disabled
    expect((radios[0] as HTMLInputElement).disabled).toBe(false);
    expect((radios[1] as HTMLInputElement).disabled).toBe(true);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("submits the entered document name and default fountain type", async () => {
    const onSubmit = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <NewDocumentDialog
          open={true}
          onClose={() => {}}
          onSubmit={onSubmit}
        />
      );
    });

    const input = document.body.querySelector("#new-document-name") as HTMLInputElement;
    expect(input).toBeDefined();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, "Episode 2");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const submitBtn = document.body.querySelector('button[type="submit"]') as HTMLButtonElement;
    await act(async () => {
      submitBtn.click();
    });

    expect(onSubmit).toHaveBeenCalledWith("Episode 2", "fountain");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
