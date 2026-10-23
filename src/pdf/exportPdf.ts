import { isNative } from "../platform/files";
import { defaultPdfSettings, validatePdfSettings, type PdfSettings } from "./pdfSettings";

export async function screenplayPdf(
  source: string,
  settings: PdfSettings = defaultPdfSettings(),
  prose = false,
): Promise<Uint8Array> {
  const validation = validatePdfSettings(settings);
  if (validation) throw new Error(validation);
  if (isNative()) {
    const { invoke } = await import("@tauri-apps/api/core");
    const bytes = await invoke<ArrayBuffer>("render_pdf_bytes", {
      fountainText: source, settings: { ...settings, prose },
    });
    return new Uint8Array(bytes);
  }
  if (import.meta.env.DEV) {
    const response = await fetch("/__actone/pdf", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fountainText: source, settings: { ...settings, prose } }),
    });
    if (!response.ok) throw new Error(await response.text());
    return new Uint8Array(await response.arrayBuffer());
  }
  throw new Error("Open ActOne on Android to export this screenplay as PDF.");
}
