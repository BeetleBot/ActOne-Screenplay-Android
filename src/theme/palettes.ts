export type AppearanceMode = "auto" | "light" | "dark";
export type ThemeFamily = "classic" | "pitch" | "material";
export type ColorMode = "light" | "dark";
export interface Appearance { mode: AppearanceMode; family: ThemeFamily }
export interface PaletteColors {
  app: string; surface: string; elevated: string; text: string; muted: string;
  border: string; strong: string; hover: string; selection: string; accent: string;
  onAccent: string; highlight: string; success: string; successBg: string;
}

// Six local palettes, independent of the desktop theme engine.
export const palettes: Record<ThemeFamily, Record<ColorMode, PaletteColors>> = {
  classic: {
    light: { app: "#eeeeee", surface: "#ffffff", elevated: "#ffffff", text: "#101010", muted: "#505056", border: "#d0d0d4", strong: "#94949d", hover: "#e8e8ec", selection: "#d9d9e0", accent: "#252529", onAccent: "#ffffff", highlight: "#f4da83", success: "#146b38", successBg: "#e0f4e6" },
    dark: { app: "#101010", surface: "#1c1c1f", elevated: "#28282d", text: "#f0f0f2", muted: "#b7b7bf", border: "#414149", strong: "#747480", hover: "#303037", selection: "#44444f", accent: "#e4e4ea", onAccent: "#17171b", highlight: "#69531d", success: "#8ee4aa", successBg: "#193c28" },
  },
  pitch: {
    light: { app: "#ffffff", surface: "#ffffff", elevated: "#ffffff", text: "#000000", muted: "#414141", border: "#bdbdbd", strong: "#737373", hover: "#ededed", selection: "#dedede", accent: "#000000", onAccent: "#ffffff", highlight: "#ffe684", success: "#146b38", successBg: "#e0f4e6" },
    dark: { app: "#000000", surface: "#080808", elevated: "#181818", text: "#ffffff", muted: "#c5c5c5", border: "#454545", strong: "#818181", hover: "#202020", selection: "#363636", accent: "#ffffff", onAccent: "#000000", highlight: "#665117", success: "#8ee4aa", successBg: "#13331f" },
  },
  material: {
    light: { app: "#f7f8fc", surface: "#ffffff", elevated: "#e8eef9", text: "#192333", muted: "#4c596c", border: "#cdd5e2", strong: "#8796af", hover: "#eaf0fa", selection: "#dde8fc", accent: "#315da8", onAccent: "#ffffff", highlight: "#f5df91", success: "#146b38", successBg: "#e0f4e6" },
    dark: { app: "#10141c", surface: "#1a202c", elevated: "#252e3e", text: "#edf2ff", muted: "#bac5d9", border: "#39465b", strong: "#71829d", hover: "#263044", selection: "#283d60", accent: "#adc7ff", onAccent: "#102e5c", highlight: "#65521f", success: "#8ee4aa", successBg: "#193c28" },
  },
};

const preferenceKey = "actone-mobile-appearance";
export function readAppearance(): Appearance {
  try {
    const stored = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
    return { mode: ["auto", "light", "dark"].includes(stored?.mode) ? stored.mode : "auto",
      family: ["classic", "pitch", "material"].includes(stored?.family) ? stored.family : "classic" };
  } catch { return { mode: "auto", family: "classic" }; }
}
export function saveAppearance(appearance: Appearance) {
  try { localStorage.setItem(preferenceKey, JSON.stringify(appearance)); } catch { /* Live themes remain usable without storage. */ }
}
export function resolveColorMode(mode: AppearanceMode, systemDark: boolean): ColorMode {
  return mode === "auto" ? systemDark ? "dark" : "light" : mode;
}

export type MaterialPalette = Record<ColorMode, PaletteColors>;
export function parseMaterialPalette(value: unknown): MaterialPalette | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  for (const mode of ["light", "dark"]) {
    const colors = record[mode];
    if (!colors || typeof colors !== "object") return null;
    for (const key of Object.keys(palettes.material.light)) {
      const color = (colors as Record<string, unknown>)[key];
      if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) return null;
    }
  }
  return value as MaterialPalette;
}
export function readMaterialPalette(): MaterialPalette | null {
  try { return parseMaterialPalette(JSON.parse(localStorage.getItem("actone-mobile-material-colors") ?? "null")); } catch { return null; }
}
