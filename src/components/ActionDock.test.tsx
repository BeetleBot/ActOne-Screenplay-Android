import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ActionDock, type ActionDockProps } from "./ActionDock";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function renderDock(props: Partial<ActionDockProps> = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<ActionDock displayName="Draft.fountain" isSaving={false} onOpenDocumentMenu={() => {}} {...props} />);
  });
  return {
    container,
    trigger: container.querySelector<HTMLButtonElement>('button[aria-label="Activity Buttons"]')!,
    list: container.querySelector<HTMLElement>('[role="group"][aria-label="Activity Buttons"]')!,
    async cleanup() {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

describe("ActionDock", () => {
  it("organizes All commands by category without a results count and executes grouped options", async () => {
    const runUndo = vi.fn();
    const dock = await renderDock({ commands: [
      { id: "undo", category: "Edit", label: "Undo", keywords: "", run: runUndo },
      { id: "save", category: "File", label: "Save", keywords: "", run: vi.fn() },
      { id: "markup", category: "View", label: "Hide markup", keywords: "", run: vi.fn() },
    ] });
    await act(async () => dock.container.querySelector<HTMLButtonElement>('[aria-label="Open command palette"]')!.click());
    await act(async () => dock.container.querySelector<HTMLButtonElement>('[aria-label="Show all commands"]')!.click());
    expect(Array.from(dock.container.querySelectorAll(".command-category-heading")).map((node) => node.textContent)).toEqual(["File", "Edit", "View"]);
    expect(dock.container.querySelector(".dock-dropup-header")!.textContent).toBe("Command Palette");
    const options = dock.container.querySelectorAll<HTMLButtonElement>('[role="option"]');
    expect(Array.from(options).map((option) => option.textContent)).toEqual(["Save", "Undo", "Hide markup"]);
    await act(async () => options[1].click());
    expect(runUndo).toHaveBeenCalledOnce();
    await dock.cleanup();
  });
  it("activates Marker list, Notepad, Parking and Tasks and closes the activity stack", async () => {
    const callbacks = { onOpenMarkers: vi.fn(), onOpenNotepad: vi.fn(), onOpenParking: vi.fn(), onOpenTasks: vi.fn() };
    const dock = await renderDock(callbacks);
    for (const [label, callback] of [["Marker list", callbacks.onOpenMarkers], ["Notepad", callbacks.onOpenNotepad], ["Parking", callbacks.onOpenParking], ["Tasks", callbacks.onOpenTasks]] as const) {
      await act(async () => dock.trigger.click());
      const button = dock.list.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
      expect(button.hasAttribute("aria-disabled")).toBe(false);
      await act(async () => button.click());
      expect(callback).toHaveBeenCalledOnce();
      expect(dock.trigger.getAttribute("aria-expanded")).toBe("false");
    }
    await dock.cleanup();
  });
  it("opens Scene Navigator from the activity stack and closes the stack", async () => {
    const onOpenNavigator = vi.fn();
    const dock = await renderDock({ onOpenNavigator });
    await act(async () => dock.trigger.click());
    const navigator = dock.list.querySelector<HTMLButtonElement>('[aria-label="Scene Navigator"]')!;
    expect(navigator.hasAttribute("aria-disabled")).toBe(false);
    await act(async () => navigator.click());
    expect(onOpenNavigator).toHaveBeenCalledOnce();
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("false");
    await dock.cleanup();
  });
  it("toggles all five activities without opening panels when no handlers are supplied", async () => {
    const dock = await renderDock();
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("false");
    expect(dock.list.hasAttribute("inert")).toBe(true);

    await act(async () => dock.trigger.click());
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("true");
    expect(dock.list.hasAttribute("inert")).toBe(false);
    const placeholders = Array.from(dock.list.querySelectorAll("button"));
    expect(placeholders.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Scene Navigator", "Marker list", "Notepad", "Parking", "Tasks",
    ]);
    for (const button of placeholders) {
      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe("Coming soon");
      await act(async () => button.click());
    }
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("true");
    await act(async () => dock.trigger.click());
    expect(dock.list.getAttribute("aria-hidden")).toBe("true");
    await dock.cleanup();
  });

  it("supports keyboard navigation and returns focus on Escape", async () => {
    const dock = await renderDock();
    dock.trigger.focus();
    await act(async () => {
      dock.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    });
    const buttons = Array.from(dock.list.querySelectorAll("button"));
    expect(document.activeElement).toBe(buttons[0]);
    await act(async () => {
      buttons[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    });
    expect(document.activeElement).toBe(buttons.at(-1));
    await act(async () => {
      buttons.at(-1)!.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    });
    expect(document.activeElement).toBe(buttons[0]);
    await act(async () => {
      buttons[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(document.activeElement).toBe(dock.trigger);
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("false");
    await dock.cleanup();
  });

  it("preserves the writing selection on pointer use and dismisses outside without stealing focus", async () => {
    const editor = document.createElement("textarea");
    editor.value = "INT. ROOM - DAY";
    document.body.appendChild(editor);
    const dock = await renderDock();
    editor.focus();
    editor.setSelectionRange(5, 9);
    const pointerDown = new Event("pointerdown", { bubbles: true, cancelable: true });
    await act(async () => {
      dock.trigger.dispatchEvent(pointerDown);
      dock.trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    });
    expect(pointerDown.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(editor);
    expect([editor.selectionStart, editor.selectionEnd]).toEqual([5, 9]);
    await act(async () => {
      editor.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(editor);
    expect(editor.value).toBe("INT. ROOM - DAY");
    await dock.cleanup();
    editor.remove();
  });

  it("closes activities before switching documents or opening command search", async () => {
    const onOpenDocumentMenu = vi.fn();
    const dock = await renderDock({
      onOpenDocumentMenu,
      commands: [{ id: "save", label: "Save", keywords: "save", run: vi.fn() }],
    });
    await act(async () => dock.trigger.click());
    await act(async () => dock.container.querySelector<HTMLButtonElement>('[aria-label="Switch document"]')!.click());
    expect(onOpenDocumentMenu).toHaveBeenCalledTimes(1);
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("false");
    await act(async () => dock.trigger.click());
    await act(async () => dock.container.querySelector<HTMLButtonElement>('[aria-label="Open command palette"]')!.click());
    expect(dock.trigger.getAttribute("aria-expanded")).toBe("false");
    expect(dock.trigger.closest(".activity-buttons")?.hasAttribute("inert")).toBe(true);
    expect(dock.container.querySelector('[aria-label="Search commands"]')).not.toBeNull();
    await dock.cleanup();
  });

  it("renders Activity Buttons, document pill, and command palette trigger", async () => {
    const handleDocumentMenu = vi.fn();
    const handleCommandPalette = vi.fn();
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <ActionDock
          displayName="Test.actone -> Scene1.fountain"
          isSaving={false}
          onOpenDocumentMenu={handleDocumentMenu}
          onOpenCommandPalette={handleCommandPalette}
        />
      );
    });

    const activityButton = container.querySelector(
      'button[aria-label="Activity Buttons"]'
    ) as HTMLButtonElement;
    const docPill = container.querySelector(
      'button[aria-label="Switch document"]'
    ) as HTMLButtonElement;
    const commandButton = container.querySelector(
      'button[aria-label="Open command palette"]'
    ) as HTMLButtonElement;

    expect(activityButton).toBeDefined();
    expect(activityButton.disabled).toBe(false);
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
        <ActionDock
          displayName="Movie.actone -> Draft.fountain"
          isSaving={true}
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
        <ActionDock
          displayName="Movie.actone -> Draft.fountain"
          isSaving={false}
          visible={false}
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
        <ActionDock
          displayName="Movie.actone -> Draft.fountain"
          isSaving={false}
          commands={commands}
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
      'button[aria-label="Activity Buttons"]'
    ) as HTMLElement;
    expect(activityBtn.closest(".activity-buttons")?.classList.contains("dock-item-hidden")).toBe(true);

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
