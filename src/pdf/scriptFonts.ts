import { isNative } from "../platform/files";

export const SCRIPT_FONTS: Record<string, { label: string; start: number; end: number; fonts: string[] }> = {
  tamil: { label: "Tamil", start: 0x0b80, end: 0x0bff, fonts: ["Mukta Malar", "Noto Sans Tamil"] },
  devanagari: { label: "Devanagari", start: 0x0900, end: 0x097f, fonts: ["Mukta"] },
  telugu: { label: "Telugu", start: 0x0c00, end: 0x0c7f, fonts: ["Hind Guntur", "Noto Sans Telugu"] },
  kannada: { label: "Kannada", start: 0x0c80, end: 0x0cff, fonts: ["Baloo Tamma 2", "Noto Sans Kannada"] },
  malayalam: { label: "Malayalam", start: 0x0d00, end: 0x0d7f, fonts: ["Baloo Chettan 2", "Noto Sans Malayalam"] },
  bengali: { label: "Bengali", start: 0x0980, end: 0x09ff, fonts: ["Hind Siliguri", "Noto Sans Bengali"] },
  gujarati: { label: "Gujarati", start: 0x0a80, end: 0x0aff, fonts: ["Hind Vadodara", "Mukta Vaani"] },
  gurmukhi: { label: "Gurmukhi", start: 0x0a00, end: 0x0a7f, fonts: ["Baloo Paaji 2", "Mukta Mahee"] },
  oriya: { label: "Oriya", start: 0x0b00, end: 0x0b7f, fonts: ["Baloo Bhaina 2"] },
};

export function detectScripts(text: string): string[] {
  const found = new Set<string>();
  for (const character of text) {
    const code = character.codePointAt(0)!;
    for (const [script, { start, end }] of Object.entries(SCRIPT_FONTS)) {
      if (code >= start && code <= end) found.add(script);
    }
  }
  return [...found];
}

export async function availablePdfFonts(): Promise<string[]> {
  if (isNative()) {
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<string[]>("list_pdf_fonts");
  }
  if (import.meta.env.DEV) {
    const response = await fetch("/__actone/pdf/fonts");
    if (response.ok) return response.json() as Promise<string[]>;
  }
  return [];
}
