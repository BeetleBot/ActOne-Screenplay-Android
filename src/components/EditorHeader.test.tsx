import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { EditorHeader } from "./EditorHeader";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("EditorHeader", () => {
  it("renders screenplay name and status", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorHeader
          displayName="My Pilot"
          status="Saved"
          typewriter={false}
          visible={true}
          onRename={() => {}}
        />
      );
    });

    expect(container.textContent).toContain("My Pilot");
    expect(container.textContent).toContain("Saved");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("applies hidden class when visible is false", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorHeader
          displayName="My Pilot"
          status="Saved"
          typewriter={false}
          visible={false}
          onRename={() => {}}
        />
      );
    });

    const header = container.querySelector("header");
    expect(header?.classList.contains("hidden")).toBe(true);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("triggers onRename when clicked", async () => {
    const onRename = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorHeader
          displayName="My Pilot"
          status="Saved"
          typewriter={false}
          visible={true}
          onRename={onRename}
        />
      );
    });

    const button = container.querySelector("button.document-title-button");
    expect(button).toBeDefined();

    await act(async () => {
      (button as HTMLButtonElement)?.click();
    });

    expect(onRename).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
