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
    expect(host.querySelector("#pdf-prosestyle-select")).not.toBeNull();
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

it("toggles each formatting option independently with native buttons", async () => {
  const settings = defaultPdfSettings();
  const onSettingsChange = vi.fn();
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const testGlobal = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  testGlobal.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await act(async () => root.render(
      <PdfExportPage source="" title="Draft" initialSettings={settings}
        onSettingsChange={onSettingsChange} onExport={vi.fn()} />,
    ));
    await act(async () => host.querySelector<HTMLButtonElement>("#pdf-tab-1")?.click());
    const group = host.querySelector(".pdf-style-toggles");
    const buttons = group?.querySelectorAll("button");
    expect(buttons).toHaveLength(3);
    if (!buttons) throw new Error("Missing element-style buttons");
    const previous = buttons[0].getAttribute("aria-pressed");
    const other = buttons[1].getAttribute("aria-pressed");
    await act(async () => buttons[0].click());
    expect(buttons[0].getAttribute("aria-pressed")).toBe(previous === "true" ? "false" : "true");
    expect(buttons[1].getAttribute("aria-pressed")).toBe(other);
    expect(onSettingsChange).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete testGlobal.IS_REACT_ACT_ENVIRONMENT;
  }
});

it("changes each watermark opacity through its native range input", async () => {
  const settings = defaultPdfSettings();
  const onSettingsChange = vi.fn();
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const testGlobal = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  testGlobal.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await act(async () => root.render(
      <PdfExportPage source="" title="Draft" initialSettings={{
        ...settings,
        watermarkSettings: { ...settings.watermarkSettings, headerEnabled: true, footerEnabled: true, centerEnabled: true },
      }} onSettingsChange={onSettingsChange} onExport={vi.fn()} />,
    ));
    await act(async () => host.querySelector<HTMLButtonElement>("#pdf-tab-2")?.click());
    const ranges = [...host.querySelectorAll<HTMLInputElement>('input[type="range"]')];
    expect(ranges).toHaveLength(3);
    for (const [index, key] of (["headerOpacity", "footerOpacity", "centerOpacity"] as const).entries()) {
      const range = ranges[index];
      expect([range.min, range.max, range.step]).toEqual(["10", "100", "5"]);
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(range, "65");
        range.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(onSettingsChange).toHaveBeenLastCalledWith(expect.objectContaining({
        watermarkSettings: expect.objectContaining({ [key]: 65 }),
      }));
      expect(range.getAttribute("aria-valuetext")).toBe("65%");
    }
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete testGlobal.IS_REACT_ACT_ENVIRONMENT;
  }
});
