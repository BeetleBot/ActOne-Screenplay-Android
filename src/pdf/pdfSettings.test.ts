import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newProject, openProject, projectBytes } from "../document/project";
import { defaultPdfSettings, pdfSettingsFromProject, validatePdfSettings } from "./pdfSettings";
import { detectScripts } from "./scriptFonts";
import { handleMockActoneInvoke } from "../test/mockNativeActone";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (cmd: string, args: Record<string, unknown>) => handleMockActoneInvoke(cmd, args),
}));

beforeEach(() => {
  (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
});

afterEach(() => {
  delete (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("PDF project preferences", () => {
  it("reads desktop formats, numbering, and watermarks without losing defaults", () => {
    const settings = pdfSettingsFromProject({
      elementFormats: { dialogue: { italic: true } },
      sceneNumberMode: "mirror",
      watermarkSettings: { headerEnabled: true, headerText: "REVIEW" },
    });
    expect(settings.elementFormats.dialogue).toEqual({ bold: false, italic: true, underline: false });
    expect(settings.elementFormats.scene_heading.bold).toBe(true);
    expect(settings.sceneNumberMode).toBe("mirror");
    expect(settings.watermarkSettings.headerText).toBe("REVIEW");
    expect(settings.watermarkSettings.centerOpacity).toBe(40);
  });

  it("retains Android PDF preferences through .actone save and open", async () => {
    const project = newProject("PDF draft");
    const preferences = defaultPdfSettings();
    preferences.paperSize = "a4";
    preferences.exportSections = true;
    preferences.watermarkSettings.centerType = "image";
    preferences.watermarkSettings.centerImageData = "data:image/png;base64,dGVzdA==";
    project.bundle.settings.pdfExportSettings = preferences;
    const reopened = await openProject(await projectBytes(project), "PDF draft.actone");
    expect(pdfSettingsFromProject(reopened.bundle.settings)).toEqual(preferences);
  });

  it("requires an accessible image when an image watermark is enabled", () => {
    const settings = defaultPdfSettings();
    settings.watermarkSettings.centerEnabled = true;
    settings.watermarkSettings.centerType = "image";
    settings.watermarkSettings.centerImagePath = "C:/desktop/logo.png";
    expect(validatePdfSettings(settings)).toContain("Choose an image");
    settings.watermarkSettings.centerImageData = "data:image/png;base64,AAA=";
    expect(validatePdfSettings(settings)).toBeNull();
  });

  it("detects the same nine Indic scripts as desktop", () => {
    expect(detectScripts("தமிழ் हिंदी తెలుగు ಕನ್ನಡ മലയാളം বাংলা ગુજરાતી ਪੰਜਾਬੀ ଓଡ଼ିଆ"))
      .toEqual(["tamil", "devanagari", "telugu", "kannada", "malayalam", "bengali", "gujarati", "gurmukhi", "oriya"]);
  });
});
