import { parseFdxToFountain } from "./fdxParser";
import { parseFadeInToFountain } from "./fadeinParser";
import { stripFountainForExport, type StripFountainOptions } from "./fountainExport";
import { isNative, type PickedFile } from "../platform/files";

export { stripFountainForExport, type StripFountainOptions };

export type ScreenplayFormat = "fountain" | "fdx" | "fadein";

export interface ScreenplayExportSettings {
  format: ScreenplayFormat;
  titlePage: boolean;
  sections: boolean;
  synopses: boolean;
}

export async function importScreenplay(file: PickedFile): Promise<string> {
  const name = file.name.toLowerCase();
  let fountain: string;

  if (name.endsWith(".pdf")) {
    if (!isNative()) throw new Error("PDF import requires the Android app.");
    const { invoke } = await import("@tauri-apps/api/core");
    fountain = await invoke<string>("import_pdf_screenplay", {
      bytes: Array.from(file.bytes),
    });
  } else if (name.endsWith(".fadein") || name.endsWith(".fdx")) {
    if (isNative()) {
      const { invoke } = await import("@tauri-apps/api/core");
      fountain = await invoke<string>("import_script_content", {
        name: file.name,
        bytes: Array.from(file.bytes),
      });
    } else if (name.endsWith(".fadein")) {
      fountain = parseFadeInToFountain(file.bytes);
    } else {
      fountain = parseFdxToFountain(new TextDecoder().decode(file.bytes));
    }
  } else if (name.endsWith(".fountain")) {
    fountain = new TextDecoder().decode(file.bytes);
  } else {
    throw new Error("Choose a PDF, Fountain, FDX, or Fade In screenplay.");
  }

  const normalized = fountain.replace(/\r\n?/g, "\n").trim();
  if (!normalized) throw new Error("The screenplay contains no readable text.");
  return normalized;
}

export async function screenplayExportBytes(
  fountain: string,
  settings: ScreenplayExportSettings
): Promise<Uint8Array> {
  const options = {
    titlePage: settings.titlePage,
    sections: settings.format === "fountain" && settings.sections,
    synopses: settings.format === "fountain" && settings.synopses,
  };
  const cleaned = isNative()
    ? await (await import("@tauri-apps/api/core")).invoke<string>("prepare_fountain_export", {
        rawText: fountain,
        options,
      })
    : stripFountainForExport(fountain, options);
  if (settings.format === "fountain") return new TextEncoder().encode(cleaned);
  if (!isNative()) throw new Error("FDX and Fade In export require the Android app.");

  const { invoke } = await import("@tauri-apps/api/core");
  const response = await invoke<ArrayBuffer>("generate_screenplay_export", {
    fountainText: cleaned,
    format: settings.format,
  });
  return new Uint8Array(response);
}
