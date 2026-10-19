import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { EditorBottomBar } from "./EditorBottomBar";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("EditorBottomBar", () => {
  it("renders activity button (disabled), document pill, and command palette trigger", async () => {
    const handleDocumentMenu = vi.fn();
    const handleCommandPalette = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorBottomBar
          displayName="Test.actone -> Scene1.fountain"
          isSaving={false}
          onOpenActivityBar={() => {}}
          onOpenDocumentMenu={handleDocumentMenu}
          onOpenCommandPalette={handleCommandPalette}
        />
      );
    });

    const activityButton = container.querySelector(
      'button[aria-label="Activity Bar (Coming soon)"]'
    ) as HTMLButtonElement;
    const docPill = container.querySelector(
      'button[aria-label="Switch document"]'
    ) as HTMLButtonElement;
    const commandButton = container.querySelector(
      'button[aria-label="Open command palette"]'
    ) as HTMLButtonElement;

    expect(activityButton).toBeDefined();
    expect(activityButton.disabled).toBe(true);
    expect(docPill).toBeDefined();
    expect(docPill.textContent).toContain("Test.actone -> Scene1.fountain");
    expect(commandButton).toBeDefined();

    await act(async () => {
      docPill.click();
      commandButton.click();
    });

    expect(handleDocumentMenu).toHaveBeenCalledTimes(1);
    expect(handleCommandPalette).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("shows saving status when saving", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorBottomBar
          displayName="Movie.actone -> Draft.fountain"
          isSaving={true}
          onOpenActivityBar={() => {}}
          onOpenDocumentMenu={() => {}}
          onOpenCommandPalette={() => {}}
        />
      );
    });

    const docPill = container.querySelector(
      'button[aria-label="Switch document"]'
    ) as HTMLButtonElement;

    expect(docPill.classList.contains("saving")).toBe(true);
    expect(docPill.textContent).toContain("Saving...");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("applies dock-hidden class when visible is false", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorBottomBar
          displayName="Movie.actone -> Draft.fountain"
          isSaving={false}
          visible={false}
          onOpenActivityBar={() => {}}
          onOpenDocumentMenu={() => {}}
          onOpenCommandPalette={() => {}}
        />
      );
    });

    const dock = container.querySelector(".editor-bottom-dock") as HTMLElement;
    expect(dock.classList.contains("dock-hidden")).toBe(true);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("elongates into search bar on command button click and executes command from upward drop-up", async () => {
    const runSave = vi.fn();
    const runPdf = vi.fn();
    const commands = [
      { id: "save", label: "Save screenplay", keywords: "save write", run: runSave },
      { id: "pdf", label: "Export PDF", keywords: "export print", run: runPdf },
    ];

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EditorBottomBar
          displayName="Movie.actone -> Draft.fountain"
          isSaving={false}
          commands={commands}
          onOpenActivityBar={() => {}}
          onOpenDocumentMenu={() => {}}
        />
      );
    });

    const commandButton = container.querySelector(
      'button[aria-label="Open command palette"]'
    ) as HTMLButtonElement;
    expect(commandButton).toBeDefined();

    // Click command button -> morphs into search bar
    await act(async () => {
      commandButton.click();
    });

    const searchInput = container.querySelector(
      'input[aria-label="Search commands"]'
    ) as HTMLInputElement;
    expect(searchInput).toBeDefined();

    // Activity button and doc pill should be hidden during search
    const activityBtn = container.querySelector(
      'button[aria-label="Activity Bar (Coming soon)"]'
    ) as HTMLElement;
    expect(activityBtn.classList.contains("dock-item-hidden")).toBe(true);

    // Type "pdf" into search bar -> drop-up list appears
    await act(async () => {
      searchInput.value = "pdf";
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
      // also fire onChange
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value"
      )?.set;
      nativeInputValueSetter?.call(searchInput, "pdf");
      searchInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    // Alternatively, click the "Show all commands" button
    const showAllBtn = container.querySelector(
      'button[aria-label="Show all commands"]'
    ) as HTMLButtonElement;
    await act(async () => {
      showAllBtn.click();
    });

    const dropUpList = container.querySelector(".dock-dropup-list") as HTMLElement;
    expect(dropUpList).toBeDefined();

    const pdfOption = Array.from(container.querySelectorAll(".dock-dropup-item")).find(
      (el) => el.textContent?.includes("Export PDF")
    ) as HTMLButtonElement;
    expect(pdfOption).toBeDefined();

    // Click option -> executes run and closes search
    await act(async () => {
      pdfOption.click();
    });

    expect(runPdf).toHaveBeenCalledTimes(1);

    // Search bar should be closed and normal dock restored
    const restoredCommandBtn = container.querySelector(
      'button[aria-label="Open command palette"]'
    ) as HTMLButtonElement;
    expect(restoredCommandBtn).toBeDefined();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
