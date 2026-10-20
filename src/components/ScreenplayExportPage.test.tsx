import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ScreenplayExportPage } from "./ScreenplayExportPage";

// @ts-expect-error React 19 testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("ScreenplayExportPage", () => {
  it("offers three formats and passes the selected export settings", async () => {
    const onExport = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(<ScreenplayExportPage title="Draft" onClose={onClose} onExport={onExport} />);
    });

    expect(document.body.textContent).toContain("Fountain");
    expect(document.body.textContent).toContain("Final Draft");
    expect(document.body.textContent).toContain("Fade In");

    const fdx = Array.from(document.body.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Final Draft"));
    await act(async () => { fdx?.click(); });
    expect(document.body.textContent).not.toContain("Synopses (=");

    const exportButton = Array.from(document.body.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Export Final Draft"));
    await act(async () => { exportButton?.click(); });
    expect(onExport).toHaveBeenCalledWith({
      format: "fdx", titlePage: true, sections: false, synopses: false,
    }, "Draft");
    expect(document.body.textContent).toContain("Export Successful");
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => { root.unmount(); });
    host.remove();
  });
});
