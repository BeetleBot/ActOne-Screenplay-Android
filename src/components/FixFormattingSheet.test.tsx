import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, it, expect, vi } from "vitest";
import { FixFormattingSheet } from "./FixFormattingSheet";
import type { FixFormattingReport } from "../utils/fixFormatting";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("FixFormattingSheet", () => {
  const mockReport: FixFormattingReport = {
    formattedText: "INT. OFFICE - DAY\n\nJOHN\nHello.",
    linesRemoved: 2,
    dialogueSpacesCleaned: 1,
    syntaxPrefixesTrimmed: 0,
    notesTrimmed: 1,
    totalChanges: 4,
  };

  async function renderSheet(props: {
    open: boolean;
    onClose: () => void;
    report: FixFormattingReport | null;
  }) {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<FixFormattingSheet {...props} />);
    });
    return {
      container,
      async cleanup() {
        await act(async () => root.unmount());
        container.remove();
      },
    };
  }

  it("does not render when closed or report is null", async () => {
    const res1 = await renderSheet({ open: false, onClose: vi.fn(), report: mockReport });
    expect(res1.container.children.length).toBe(0);
    await res1.cleanup();

    const res2 = await renderSheet({ open: true, onClose: vi.fn(), report: null });
    expect(res2.container.children.length).toBe(0);
    await res2.cleanup();
  });

  it("renders report statistics when open", async () => {
    const handleClose = vi.fn();
    const res = await renderSheet({ open: true, onClose: handleClose, report: mockReport });

    expect(res.container.textContent).toContain("Format Cleaned & Fixed");
    expect(res.container.textContent).toContain("4 total layout adjustments applied.");
    expect(res.container.textContent).toContain("Lines Removed");
    expect(res.container.textContent).toContain("Dialogue Blank Lines Collapsed");

    const doneBtn = Array.from(res.container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Done"
    );
    expect(doneBtn?.classList.contains("format-result-done")).toBe(true);
    await act(async () => {
      doneBtn?.click();
    });
    expect(handleClose).toHaveBeenCalledTimes(1);

    await res.cleanup();
  });

  it("renders 'Already Clean' when totalChanges is 0", async () => {
    const cleanReport: FixFormattingReport = {
      formattedText: "Clean text",
      linesRemoved: 0,
      dialogueSpacesCleaned: 0,
      syntaxPrefixesTrimmed: 0,
      notesTrimmed: 0,
      totalChanges: 0,
    };

    const res = await renderSheet({ open: true, onClose: vi.fn(), report: cleanReport });
    expect(res.container.textContent).toContain("Already Clean");
    expect(res.container.textContent).toContain("Your screenplay matches all industry formatting rules.");
    await res.cleanup();
  });
});
