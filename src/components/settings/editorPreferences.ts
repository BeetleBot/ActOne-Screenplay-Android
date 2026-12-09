import { useState } from "react";

export interface EditorPreferences {
  railBehaviour: "scene" | "page";
  paginationPaperSize: "letter" | "a4";
  fontFamily: "courier-prime" | "courier-prime-sans";
  autoSaveEnabled: boolean;
  autoSaveInterval: number;
  autocompleteEnabled: boolean;
  smartQuotesEnabled: boolean;
  matchParenthesesEnabled: boolean;
  autoContdEnabled: boolean;
  hideMarkup: boolean;
  structureLinesEnabled: boolean;
  lineFocusEnabled: boolean;
}

export const defaultEditorPreferences: EditorPreferences = {
  railBehaviour: "scene",
  paginationPaperSize: "letter",
  fontFamily: "courier-prime-sans", autoSaveEnabled: true, autoSaveInterval: 300_000,
  autocompleteEnabled: false, smartQuotesEnabled: false, matchParenthesesEnabled: true,
  autoContdEnabled: true, hideMarkup: false, structureLinesEnabled: false, lineFocusEnabled: false,
};

export const autoSaveIntervals = [30_000, 60_000, 120_000, 300_000] as const;
const storageKeys: Record<keyof EditorPreferences, string> = {
  railBehaviour: "actone-rail-behaviour",
  paginationPaperSize: "actone-pagination-paper-size",
  fontFamily: "actone-font-family", autoSaveEnabled: "actone-auto-save-enabled",
  autoSaveInterval: "actone-auto-save-interval", autocompleteEnabled: "actone-autocomplete-enabled",
  smartQuotesEnabled: "actone-smart-quotes-enabled", matchParenthesesEnabled: "actone-match-parentheses-enabled",
  autoContdEnabled: "actone-auto-contd-enabled", hideMarkup: "actone-hide-syntax-enabled",
  lineFocusEnabled: "actone-line-focus-enabled",
  structureLinesEnabled: "actone-structure-lines-enabled",
};

export function readEditorPreferences(): EditorPreferences {
  const result = { ...defaultEditorPreferences };
  try {
    for (const key of Object.keys(storageKeys) as (keyof EditorPreferences)[]) {
      const value = localStorage.getItem(storageKeys[key]);
      if (key === "railBehaviour") {
        if (value === "scene" || value === "page") result.railBehaviour = value;
      } else if (key === "paginationPaperSize") {
        if (value === "letter" || value === "a4") result.paginationPaperSize = value;
      } else if (key === "fontFamily") {
        if (value === "courier-prime" || value === "courier-prime-sans") result.fontFamily = value;
      } else if (key === "autoSaveInterval") {
        if (autoSaveIntervals.some((interval) => interval === Number(value))) result.autoSaveInterval = Number(value);
      } else if (value === "true" || value === "false") result[key] = value === "true";
    }
  } catch { /* Storage may be unavailable; the current session still works. */ }
  return result;
}

export function useEditorPreferences() {
  const [preferences, setPreferences] = useState(readEditorPreferences);
  const updatePreferences = (patch: Partial<EditorPreferences>) => {
    try {
      for (const key of Object.keys(patch) as (keyof EditorPreferences)[]) {
        localStorage.setItem(storageKeys[key], String(patch[key]));
      }
    } catch { /* Keep live settings usable even if storage is unavailable. */ }
    setPreferences((current) => ({ ...current, ...patch }));
  };
  return { preferences, updatePreferences };
}
