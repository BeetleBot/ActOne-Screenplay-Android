import { DEFAULT_PROSE_EXPORT_STYLE, PROSE_EXPORT_STYLES } from "../constants/proseExportStyles";

export interface ElementFormat {
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

export const ELEMENT_LABELS = {
  scene_heading: "Scene heading", action: "Action", character: "Character",
  parenthetical: "Parenthetical", dialogue: "Dialogue", lyrics: "Lyrics",
  transition: "Transition", shot: "Shot", centered_text: "Centered text",
};
export type ElementKey = keyof typeof ELEMENT_LABELS;
export type ElementFormats = Record<ElementKey, ElementFormat>;

export interface WatermarkSettings {
  headerEnabled: boolean;
  headerText: string;
  headerOpacity: number;
  footerEnabled: boolean;
  footerText: string;
  footerOpacity: number;
  centerEnabled: boolean;
  centerType: "text" | "image";
  centerText: string;
  centerImagePath: string;
  centerImageData: string;
  centerImageName: string;
  centerOpacity: number;
  centerGrayscale: boolean;
}

export interface PdfSettings {
  paperSize: "letter" | "a4";
  fontFamily: "courier-prime" | "courier-prime-sans";
  proseStyle: string;
  exportTitlePage: boolean;
  exportSections: boolean;
  exportSynopses: boolean;
  exportSceneColors: boolean;
  scenePageBreaks: boolean;
  sceneNumberMode: "off" | "left_side" | "mirror";
  autoContd: boolean;
  elementFormats: ElementFormats;
  watermarkSettings: WatermarkSettings;
  scriptFonts: Record<string, string>;
}

export function defaultPdfSettings(): PdfSettings {
  const elementFormats = Object.fromEntries(
    Object.keys(ELEMENT_LABELS).map((key) => [key, {
      bold: key === "scene_heading" || key === "shot", italic: false, underline: false,
    }]),
  ) as ElementFormats;
  return {
    paperSize: "letter", fontFamily: "courier-prime", proseStyle: DEFAULT_PROSE_EXPORT_STYLE, exportTitlePage: true,
    exportSections: false, exportSynopses: false, exportSceneColors: false,
    scenePageBreaks: false, sceneNumberMode: "left_side", autoContd: true,
    elementFormats, scriptFonts: {},
    watermarkSettings: {
      headerEnabled: false, headerText: "", headerOpacity: 100,
      footerEnabled: false, footerText: "", footerOpacity: 100,
      centerEnabled: false, centerType: "text", centerText: "",
      centerImagePath: "", centerImageData: "", centerImageName: "",
      centerOpacity: 40, centerGrayscale: false,
    },
  };
}

// Accept the desktop settings.json keys, and retain mobile's full PDF preferences.
export function pdfSettingsFromProject(saved: Record<string, unknown>): PdfSettings {
  const defaults = defaultPdfSettings();
  const stored = saved.pdfExportSettings as Partial<PdfSettings> | undefined;
  const formats = (saved.elementFormats ?? stored?.elementFormats) as Partial<ElementFormats> | undefined;
  const elementFormats = { ...defaults.elementFormats };
  for (const key of Object.keys(ELEMENT_LABELS) as ElementKey[]) {
    elementFormats[key] = { ...elementFormats[key], ...formats?.[key] };
  }
  const result = {
    ...defaults, ...stored,
    elementFormats,
    sceneNumberMode: saved.sceneNumberMode ?? stored?.sceneNumberMode ?? defaults.sceneNumberMode,
    watermarkSettings: {
      ...defaults.watermarkSettings, ...stored?.watermarkSettings,
      ...(saved.watermarkSettings as Partial<WatermarkSettings> | undefined),
    },
  } as PdfSettings;
  if (!["letter", "a4"].includes(result.paperSize)) result.paperSize = defaults.paperSize;
  if (!["courier-prime", "courier-prime-sans"].includes(result.fontFamily)) result.fontFamily = defaults.fontFamily;
  if (!PROSE_EXPORT_STYLES.some((style) => style.id === result.proseStyle)) result.proseStyle = defaults.proseStyle;
  if (!["off", "left_side", "mirror"].includes(result.sceneNumberMode)) result.sceneNumberMode = defaults.sceneNumberMode;
  return result;
}

export function validatePdfSettings(settings: PdfSettings): string | null {
  const watermark = settings.watermarkSettings;
  if (watermark.centerEnabled && watermark.centerType === "image" && !watermark.centerImageData) {
    return "Choose an image for the center watermark.";
  }
  return null;
}
