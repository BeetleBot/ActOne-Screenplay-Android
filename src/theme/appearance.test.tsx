import { act } from "react";
import { createRoot } from "react-dom/client";
import { getContrastRatio } from "@mui/material/styles";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppearanceProvider, applyAppearance } from "./AppearanceProvider";
import { palettes, readAppearance, resolveColorMode, saveAppearance, type ThemeFamily, type ColorMode } from "./palettes";
import { createAppTheme } from "./theme";
import { SettingsPage } from "../components/settings/SettingsPage";
import { defaultEditorPreferences } from "../components/settings/editorPreferences";
import { invoke } from "@tauri-apps/api/core";
import { parseMaterialPalette, readMaterialPalette } from "./palettes";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

// @ts-expect-error React testing flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); document.documentElement.removeAttribute("style"); delete document.documentElement.dataset.colorMode; delete document.documentElement.dataset.themeFamily; });

describe("mobile appearance palettes", () => {
  it("uses a small independent preference and recovers from invalid stored values", () => {
    expect(readAppearance()).toEqual({ mode: "auto", family: "classic" });
    saveAppearance({ mode: "light", family: "pitch" });
    expect(readAppearance()).toEqual({ mode: "light", family: "pitch" });
    localStorage.setItem("actone-mobile-appearance", '{"mode":"invalid","family":"desktop"}');
    expect(readAppearance()).toEqual({ mode: "auto", family: "classic" });
    expect(resolveColorMode("auto", true)).toBe("dark");
    expect(resolveColorMode("light", true)).toBe("light");
    expect(resolveColorMode("dark", false)).toBe("dark");
  });

  it("publishes distinct desktop-style structure colors in each active palette", () => {
    const root = document.documentElement;
    const readLines = () => ["section", "subsection", "scene"].map((lane) =>
      root.style.getPropertyValue(`--structure-line-${lane}`));
    applyAppearance({ mode: "light", family: "classic" }, false);
    expect(readLines()).toEqual(["hsl(220, 85%, 42%)", "hsl(355, 85%, 42%)", "hsl(100, 85%, 44%)"]);
    applyAppearance({ mode: "dark", family: "classic" }, false);
    expect(new Set(readLines()).size).toBe(3);
    expect(readLines()[0]).toBe("hsl(195, 85%, 60%)");
    applyAppearance({ mode: "light", family: "material" }, false, { ...palettes.material.light, accent: "#6f3b9d" });
    expect(readLines()[0]).toBe("#6f3b9d");
    expect(new Set(readLines()).size).toBe(3);
  });

  for (const family of Object.keys(palettes) as ThemeFamily[]) {
    for (const mode of ["light", "dark"] as ColorMode[]) {
      it(`keeps ${family} ${mode} text and actions readable across surfaces`, () => {
        const colors = palettes[family][mode];
        for (const background of [colors.app, colors.surface, colors.elevated, colors.hover, colors.selection]) {
          expect(getContrastRatio(colors.text, background), `main text on ${background}`).toBeGreaterThanOrEqual(4.5);
          expect(getContrastRatio(colors.muted, background), `secondary text on ${background}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(getContrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
        expect(getContrastRatio(colors.text, colors.highlight)).toBeGreaterThanOrEqual(4.5);
        const theme = createAppTheme(mode, colors);
        expect(theme.palette.background.default).toBe(colors.app);
        expect(theme.palette.text.primary).toBe(colors.text);
        applyAppearance({ family, mode }, false);
        expect(document.documentElement.style.getPropertyValue("--bg-app")).toBe(colors.app);
        expect(document.documentElement.style.getPropertyValue("--on-accent")).toBe(colors.onAccent);
      });
    }
  }
});

describe("appearance controls in Settings", () => {
  it("uses Android's Material colors across CSS and caches them for the next launch", async () => {
    const material = { light: { ...palettes.material.light, accent: "#6f3b9d", app: "#fdf7ff" }, dark: { ...palettes.material.dark, accent: "#deb7ff" } };
    vi.mocked(invoke).mockImplementation(async (command) => command === "get_material_palette" ? material : undefined);
    vi.stubGlobal("__TAURI_INTERNALS__", {});
    saveAppearance({ mode: "light", family: "material" });
    const host = document.createElement("div"); document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => root.render(<AppearanceProvider><span>App</span></AppearanceProvider>));
      expect(invoke).toHaveBeenCalledWith("get_material_palette");
      expect(document.documentElement.style.getPropertyValue("--accent-color")).toBe("#6f3b9d");
      expect(document.documentElement.style.getPropertyValue("--bg-app")).toBe("#fdf7ff");
      expect(readMaterialPalette()).toEqual(material);
      expect(parseMaterialPalette({ light: { accent: "invalid" } })).toBeNull();
    } finally { await act(async () => root.unmount()); host.remove(); }
  });
  it("keeps one selection per group, persists combinations, and follows live system changes only in Auto", async () => {
    const events = new EventTarget();
    const media = { matches: false, addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) };
    vi.stubGlobal("matchMedia", () => media);
    const host = document.createElement("div"); document.body.append(host);
    const root = createRoot(host);
    const render = () => root.render(<AppearanceProvider><SettingsPage preferences={defaultEditorPreferences} onChange={() => {}} onClose={() => {}} /></AppearanceProvider>);
    const choose = async (group: string, label: string) => {
      const container = host.querySelector(`[role="radiogroup"][aria-label="${group}"]`)!;
      const button = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find((item) => item.textContent === label)!;
      await act(async () => button.click());
      expect(container.querySelectorAll('[aria-checked="true"]')).toHaveLength(1);
    };
    try {
      await act(async () => render());
      await choose("Theme family", "Material");
      await act(async () => { media.matches = true; events.dispatchEvent(new Event("change")); });
      expect(document.documentElement.dataset.colorMode).toBe("dark");
      expect(document.documentElement.dataset.themeFamily).toBe("material");
      await choose("Color mode", "Light");
      await choose("Theme family", "Pitch");
      expect(document.documentElement.style.getPropertyValue("--bg-app")).toBe("#ffffff");
      await act(async () => { media.matches = false; events.dispatchEvent(new Event("change")); media.matches = true; events.dispatchEvent(new Event("change")); });
      expect(document.documentElement.dataset.colorMode).toBe("light");
      expect(readAppearance()).toEqual({ mode: "light", family: "pitch" });
      await act(async () => root.render(null));
      await act(async () => render());
      expect(document.documentElement.dataset.colorMode).toBe("light");
      expect(document.documentElement.dataset.themeFamily).toBe("pitch");
      await choose("Color mode", "Auto");
      expect(document.documentElement.style.getPropertyValue("--bg-app")).toBe("#000000");
    } finally { await act(async () => root.unmount()); host.remove(); }
  });
});
