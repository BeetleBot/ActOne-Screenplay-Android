import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { defaultPdfSettings } from "../../pdf/pdfSettings";
import { PdfExportPage } from "./PdfExportPage";

const renderPdf = vi.hoisted(() => vi.fn());
vi.mock("../../pdf/exportPdf", () => ({ screenplayPdf: renderPdf }));
vi.mock("./PdfPreview", () => ({
  PdfPreview: ({ bytes, onClose }: { bytes: Uint8Array; onClose: () => void }) =>
    <button onClick={onClose}>Close preview of {bytes.length} bytes</button>,
}));

it("previews the current options without exporting and returns to the same form", async () => {
  const settings = defaultPdfSettings();
  const source = "A prose document.";
  renderPdf.mockResolvedValue(new Uint8Array([1, 2, 3]));
  const onExport = vi.fn().mockResolvedValue(false);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const testGlobal = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  testGlobal.IS_REACT_ACT_ENVIRONMENT = true;
  const click = async (label: string) => {
    const button = [...host.querySelectorAll("button")].find((element) =>
      element.getAttribute("aria-label") === label || element.textContent === label);
    expect(button).toBeDefined();
    await act(async () => button?.click());
  };
  try {
    await act(async () => root.render(
      <PdfExportPage prose source={source} title="Draft" initialSettings={settings}
        onSettingsChange={vi.fn()} onExport={onExport} />,
    ));
    await click("Preview PDF");
    expect(renderPdf).toHaveBeenCalledWith(source, settings, true);
    expect(onExport).toHaveBeenCalledTimes(0);
    await click("Close preview of 3 bytes");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Preview PDF");
    await click("Export PDF");
    expect(onExport).toHaveBeenCalledWith(settings, "Draft");
    expect(renderPdf).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete testGlobal.IS_REACT_ACT_ENVIRONMENT;
  }
});
