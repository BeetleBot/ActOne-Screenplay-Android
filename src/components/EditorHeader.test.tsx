import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { EditorHeader } from "./EditorHeader";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("EditorHeader", () => {
  it("renders dynamic document name", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorHeader
          displayName="Test.actone -> file1.fountain"
          isSaving={false}
          typewriter={false}
          visible={true}
          onClick={() => {}}
        />
      );
    });

    expect(container.textContent).toContain("Test.actone -> file1.fountain");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("applies hidden class when visible is false and not saving", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorHeader
          displayName="Test.actone -> file1.fountain"
          isSaving={false}
          typewriter={false}
          visible={false}
          onClick={() => {}}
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

  it("triggers onClick to open file list when clicked", async () => {
    const onClick = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorHeader
          displayName="Test.actone -> file1.fountain"
          isSaving={false}
          typewriter={false}
          visible={true}
          onClick={onClick}
        />
      );
    });

    const button = container.querySelector("button.document-title-button");
    expect(button).toBeDefined();

    await act(async () => {
      (button as HTMLButtonElement)?.click();
    });

    expect(onClick).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("shows Saving... with saving class even when visible is false", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorHeader
          displayName="Test.actone -> file1.fountain"
          isSaving={true}
          typewriter={false}
          visible={false}
          onClick={() => {}}
        />
      );
    });

    const header = container.querySelector("header");
    expect(header?.classList.contains("hidden")).toBe(false);

    const button = container.querySelector("button.document-title-button");
    expect(button?.classList.contains("saving")).toBe(true);
    expect(button?.textContent).toContain("Saving...");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
