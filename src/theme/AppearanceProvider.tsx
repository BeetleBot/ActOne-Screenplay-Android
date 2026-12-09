import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { invoke } from "@tauri-apps/api/core";
import { createAppTheme } from "./theme";
import { palettes, parseMaterialPalette, readMaterialPalette, readAppearance, resolveColorMode, saveAppearance, structureLineColors, type Appearance, type ColorMode, type PaletteColors } from "./palettes";

interface AppearanceContextValue extends Appearance { resolvedMode: ColorMode; updateAppearance: (patch: Partial<Appearance>) => void }
const AppearanceContext = createContext<AppearanceContextValue>({ mode: "auto", family: "classic", resolvedMode: "light", updateAppearance: () => {} });
export function useAppearance() { return useContext(AppearanceContext); }

export function applyAppearance(appearance: Appearance, systemDark: boolean, override?: PaletteColors) {
  const mode = resolveColorMode(appearance.mode, systemDark);
  const colors = override ?? palettes[appearance.family][mode];
  const root = document.documentElement;
  root.dataset.colorMode = mode;
  root.dataset.themeFamily = appearance.family;
  root.style.colorScheme = mode;
  const structure = structureLineColors(colors.accent, mode);
  const tokens = {
    "--bg-app": colors.app, "--bg-surface": colors.surface, "--bg-surface-elevated": colors.elevated,
    "--text-main": colors.text, "--text-muted": colors.muted, "--border-color": colors.border,
    "--border-strong": colors.strong, "--hover-bg": colors.hover, "--selection-bg": colors.selection,
    "--accent-color": colors.accent, "--on-accent": colors.onAccent, "--highlight-bg": colors.highlight,
    "--success-color": colors.success, "--success-bg": colors.successBg,
    "--structure-line-section": structure.section,
    "--structure-line-subsection": structure.subsection,
    "--structure-line-scene": structure.scene,
  };
  Object.entries(tokens).forEach(([key, value]) => root.style.setProperty(key, value));
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors.app);
  return { mode, colors };
}

export function initializeAppearance() {
  const appearance = readAppearance();
  const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  return applyAppearance(appearance, systemDark, appearance.family === "material" ? readMaterialPalette()?.[resolveColorMode(appearance.mode, systemDark)] : undefined);
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState(readAppearance);
  const [material, setMaterial] = useState(readMaterialPalette);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
  const mode = resolveColorMode(appearance.mode, systemDark);
  const colors = appearance.family === "material" && material ? material[mode] : palettes[appearance.family][mode];
  const theme = useMemo(() => createAppTheme(mode, colors), [mode, colors]);
  useLayoutEffect(() => {
    if (!(typeof window !== "undefined" && "__TAURI_INTERNALS__" in window)) return;
    let disposed = false;
    const refreshMaterial = () => {
      void invoke("get_material_palette").then((value) => {
        const next = parseMaterialPalette(value);
        if (disposed || !next) return;
        setMaterial((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next);
        try { localStorage.setItem("actone-mobile-material-colors", JSON.stringify(next)); } catch { /* Cache is optional. */ }
      }).catch(() => {});
    };
    refreshMaterial();
    window.addEventListener("focus", refreshMaterial);
    const visibility = () => { if (!document.hidden) refreshMaterial(); };
    document.addEventListener("visibilitychange", visibility);
    return () => { disposed = true; window.removeEventListener("focus", refreshMaterial); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  useLayoutEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const changed = () => setSystemDark(media.matches);
    changed();
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, []);
  useLayoutEffect(() => {
    applyAppearance(appearance, systemDark, colors);
    const native = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    const syncNative = () => {
      if (native) void invoke("set_app_appearance", { dark: mode === "dark", background: colors.app }).catch(() => {});
    };
    syncNative();
    window.addEventListener("focus", syncNative);
    return () => window.removeEventListener("focus", syncNative);
  }, [appearance, systemDark, mode, colors]);
  const updateAppearance = (patch: Partial<Appearance>) => {
    setAppearance((current) => {
      const next = { ...current, ...patch };
      saveAppearance(next);
      return next;
    });
  };
  return <AppearanceContext.Provider value={{ ...appearance, resolvedMode: mode, updateAppearance }}>
    <ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider>
  </AppearanceContext.Provider>;
}
