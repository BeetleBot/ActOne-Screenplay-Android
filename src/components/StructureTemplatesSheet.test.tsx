import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi } from "vitest";
import {
  STRUCTURE_TEMPLATES,
  buildStructureFountain,
} from "../screenplay/structures";
import { StructureTemplatesSheet } from "./StructureTemplatesSheet";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("Structure & Beat Sheet Templates for Android", () => {
  it("includes all 8 major industry narrative templates with valid beats", () => {
    expect(STRUCTURE_TEMPLATES.length).toBe(8);

    const names = STRUCTURE_TEMPLATES.map((t) => t.name);
    expect(names).toContain("Three-Act Structure");
    expect(names).toContain("Save the Cat!");
    expect(names).toContain("The Hero's Journey");
    expect(names).toContain("The Story Circle");
    expect(names).toContain("Freytag's Pyramid");
    expect(names).toContain("The Sequence Approach");
    expect(names).toContain("John Truby's 7 Key Steps");
    expect(names).toContain("Michael Hauge's 6-Stage Journey");

    for (const tmpl of STRUCTURE_TEMPLATES) {
      expect(tmpl.name.trim().length).toBeGreaterThan(0);
      expect(tmpl.description.trim().length).toBeGreaterThan(0);
      expect(tmpl.beats.length).toBeGreaterThan(0);
      for (const beat of tmpl.beats) {
        expect(beat.label.trim().length).toBeGreaterThan(0);
        expect(beat.description.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("builds clean Fountain structure with headings (#) and synopses (=)", () => {
    const threeAct = STRUCTURE_TEMPLATES.find((t) => t.name === "Three-Act Structure")!;
    const fountainText = buildStructureFountain(threeAct, true);

    expect(fountainText).toContain("# Three-Act Structure");
    expect(fountainText).toContain("= The foundational structure");
    expect(fountainText).toContain("# Exposition/Status Quo");
    expect(fountainText).toContain("# Climax");

    // Header omitted when requested
    const noHeader = buildStructureFountain(threeAct, false);
    expect(noHeader.startsWith("# Three-Act Structure")).toBe(false);
    expect(noHeader).toContain("# Exposition/Status Quo");
  });

  async function renderSheet(props: Parameters<typeof StructureTemplatesSheet>[0]) {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<StructureTemplatesSheet {...props} />);
    });
    return {
      container,
      async cleanup() {
        await act(async () => root.unmount());
        container.remove();
      },
    };
  }

  it("renders the StructureTemplatesSheet and triggers callbacks", async () => {
    const handleInsert = vi.fn();
    const handleAppend = vi.fn();
    const handleOverwrite = vi.fn();
    const handleCreateNew = vi.fn();
    const handleClose = vi.fn();

    const res = await renderSheet({
      open: true,
      onClose: handleClose,
      onInsertAtCursor: handleInsert,
      onAppendToEnd: handleAppend,
      onOverwrite: handleOverwrite,
      onCreateNewScript: handleCreateNew,
      hasOpenProject: true,
    });

    // Verify dialog title and list
    expect(res.container.textContent).toContain("Story Structures & Beat Sheets");
    expect(res.container.textContent).toContain("Save the Cat!");

    // Click "Save the Cat!" template card
    const saveCatCard = Array.from(res.container.querySelectorAll(".structure-template-card")).find(
      (el) => el.textContent?.includes("Save the Cat!")
    ) as HTMLElement | undefined;
    expect(saveCatCard).toBeDefined();
    await act(async () => {
      saveCatCard?.click();
    });

    // Test Insert at Cursor
    const insertBtn = Array.from(res.container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Insert at Cursor"
    );
    expect(insertBtn).toBeDefined();
    await act(async () => {
      insertBtn?.click();
    });

    expect(handleInsert).toHaveBeenCalledOnce();
    const [inserted] = handleInsert.mock.calls[0];
    expect(inserted).toContain("# Opening Image");
    expect(handleClose).toHaveBeenCalledOnce();

    await res.cleanup();
  });

  it("requires double-tap confirmation for Overwrite Screenplay", async () => {
    const handleOverwrite = vi.fn();
    const handleClose = vi.fn();

    const res = await renderSheet({
      open: true,
      onClose: handleClose,
      onInsertAtCursor: vi.fn(),
      onAppendToEnd: vi.fn(),
      onOverwrite: handleOverwrite,
      onCreateNewScript: vi.fn(),
      hasOpenProject: true,
    });

    // Initial click asks for confirmation
    const overwriteBtn = Array.from(res.container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Overwrite current document")
    );
    expect(overwriteBtn).toBeDefined();
    await act(async () => {
      overwriteBtn?.click();
    });
    expect(handleOverwrite).not.toHaveBeenCalled();

    // Second click confirms
    const confirmBtn = Array.from(res.container.querySelectorAll("button")).find(
      (b) => b.textContent?.includes("Tap again to confirm")
    );
    expect(confirmBtn).toBeDefined();
    await act(async () => {
      confirmBtn?.click();
    });
    expect(handleOverwrite).toHaveBeenCalledOnce();
    expect(handleClose).toHaveBeenCalledOnce();

    await res.cleanup();
  });

  it("supports creating a new script tab from a structure template", async () => {
    const handleCreateNew = vi.fn();
    const handleClose = vi.fn();

    const res = await renderSheet({
      open: true,
      onClose: handleClose,
      onInsertAtCursor: vi.fn(),
      onAppendToEnd: vi.fn(),
      onOverwrite: vi.fn(),
      onCreateNewScript: handleCreateNew,
      hasOpenProject: true,
    });

    const createBtn = Array.from(res.container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Add as New Document"
    );
    expect(createBtn).toBeDefined();
    await act(async () => {
      createBtn?.click();
    });

    expect(handleCreateNew).toHaveBeenCalledOnce();
    const [name, content] = handleCreateNew.mock.calls[0];
    expect(name).toBe("Three-Act_Structure");
    expect(content).toContain("# Three-Act Structure");
    expect(handleClose).toHaveBeenCalledOnce();

    await res.cleanup();
  });

  it("shows only 'Start Project with Template' when opened without an active project", async () => {
    const handleCreateNew = vi.fn();
    const handleClose = vi.fn();

    const res = await renderSheet({
      open: true,
      onClose: handleClose,
      onInsertAtCursor: vi.fn(),
      onAppendToEnd: vi.fn(),
      onOverwrite: vi.fn(),
      onCreateNewScript: handleCreateNew,
      hasOpenProject: false,
    });

    expect(res.container.textContent).toContain("Start Project with Template");
    expect(res.container.textContent).not.toContain("Insert at Cursor");
    expect(res.container.textContent).not.toContain("Append to End");
    expect(res.container.textContent).not.toContain("Overwrite current document");

    const startBtn = Array.from(res.container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Start Project with Template"
    );
    expect(startBtn).toBeDefined();
    await act(async () => {
      startBtn?.click();
    });

    expect(handleCreateNew).toHaveBeenCalledOnce();
    await res.cleanup();
  });
});
