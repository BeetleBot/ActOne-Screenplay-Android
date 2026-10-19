import { isNative } from "../platform/files";
import { stripFountainForExport } from "./fountainExport";

export type ScreenplayFormat = "fountain" | "fdx" | "fadein";

export interface ScreenplayExportSettings {
  format: ScreenplayFormat;
  titlePage: boolean;
  sections: boolean;
  synopses: boolean;
}

export async function screenplayExportBytes(
  fountain: string,
  settings: ScreenplayExportSettings
): Promise<Uint8Array> {
  const cleaned = stripFountainForExport(fountain, {
    titlePage: settings.titlePage,
    sections: settings.format === "fountain" && settings.sections,
    synopses: settings.format === "fountain" && settings.synopses,
  });
  if (settings.format === "fountain") return new TextEncoder().encode(cleaned);
  if (!isNative()) throw new Error("FDX and Fade In export require the Android app.");

  const { invoke } = await import("@tauri-apps/api/core");
  const response = await invoke<ArrayBuffer>("generate_screenplay_export", {
    fountainText: cleaned,
    format: settings.format,
  });
  return new Uint8Array(response);
}
