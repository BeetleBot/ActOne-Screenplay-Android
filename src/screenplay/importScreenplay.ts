import { parseFdxToFountain } from "./fdxParser";
import { parseFadeInToFountain } from "./fadeinParser";
import { isNative, type PickedFile } from "../platform/files";

export async function importScreenplay(file: PickedFile): Promise<string> {
  const name = file.name.toLowerCase();
  let fountain: string;

  if (name.endsWith(".pdf")) {
    if (!isNative()) throw new Error("PDF import requires the Android app.");
    const { invoke } = await import("@tauri-apps/api/core");
    fountain = await invoke<string>("import_pdf_screenplay", {
      bytes: Array.from(file.bytes),
    });
  } else if (name.endsWith(".fadein")) {
    fountain = parseFadeInToFountain(file.bytes);
  } else if (name.endsWith(".fdx")) {
    fountain = parseFdxToFountain(new TextDecoder().decode(file.bytes));
  } else if (name.endsWith(".fountain")) {
    fountain = new TextDecoder().decode(file.bytes);
  } else {
    throw new Error("Choose a PDF, Fountain, FDX, or Fade In screenplay.");
  }

  const normalized = fountain.replace(/\r\n?/g, "\n").trim();
  if (!normalized) throw new Error("The screenplay contains no readable text.");
  return normalized;
}
