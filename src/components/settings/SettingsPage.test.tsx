import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsPage } from "./SettingsPage";
import { defaultEditorPreferences, readEditorPreferences, useEditorPreferences } from "./editorPreferences";

// @ts-expect-error React test environment flag
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => localStorage.clear());

describe("Settings", () => {
  it("loads desktop defaults and validates persisted font, interval and boolean settings", () => {
    expect(readEditorPreferences()).toEqual(defaultEditorPreferences);
    localStorage.setItem("actone-rail-behaviour", "page");
    expect(readEditorPreferences().railBehaviour).toBe("page");
    localStorage.setItem("actone-rail-behaviour", "invalid");
    expect(readEditorPreferences().railBehaviour).toBe("scene");
    localStorage.setItem("actone-pagination-paper-size", "a4");
    expect(readEditorPreferences().paginationPaperSize).toBe("a4");
    localStorage.setItem("actone-pagination-paper-size", "a3");
    expect(readEditorPreferences().paginationPaperSize).toBe("letter");
    localStorage.setItem("actone-font-family", "courier-prime");
    localStorage.setItem("actone-auto-save-interval", "30000");
    localStorage.setItem("actone-smart-quotes-enabled", "true");
    expect(readEditorPreferences()).toMatchObject({ fontFamily: "courier-prime", autoSaveInterval: 30000, smartQuotesEnabled: true });
    localStorage.setItem("actone-auto-save-interval", "NaN");
    localStorage.setItem("actone-font-family", "unknown");
    expect(readEditorPreferences()).toMatchObject({ fontFamily: "courier-prime-sans", autoSaveInterval: 300000 });
  });

  it("persists requested controls, excludes crossed-out options, and closes with Android Back", async () => {
    const onClose = vi.fn();
    function Harness() {
      const { preferences, updatePreferences } = useEditorPreferences();
      return <SettingsPage preferences={preferences} onChange={updatePreferences} onClose={onClose} />;
    }
    const host = document.createElement("div"); document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => root.render(<Harness />));
      expect(host.textContent).not.toMatch(/Typewriter|Timeline|Zoom|Spellcheck/);
      await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Editor font"] [role="radio"]')!.click());
      expect(readEditorPreferences().fontFamily).toBe("courier-prime");
      for (const label of ["Autocomplete", "Smart Quotes", "Auto-match ( )", "Auto (CONT'D)", "Hide Markup", "Show structure lines", "Line Focus"]) {
        const control = host.querySelector<HTMLInputElement>(`input[role="switch"][aria-label="${label}"]`)!;
        expect(control).not.toBeNull();
        await act(async () => control.click());
      }
      expect(readEditorPreferences()).toMatchObject({ autocompleteEnabled: true, smartQuotesEnabled: true, matchParenthesesEnabled: false, autoContdEnabled: false, hideMarkup: true, structureLinesEnabled: true, lineFocusEnabled: true });
      const railBehaviour = host.querySelector<HTMLButtonElement>('#rail-behaviour')!;
      await act(async () => railBehaviour.click());
      const pageBased = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]')).find((option) => option.textContent === "Page Based")!;
      await act(async () => pageBased.click());
      expect(readEditorPreferences().railBehaviour).toBe("page");
      const size = host.querySelector<HTMLButtonElement>('#pagination-paper-size')!;
      await act(async () => size.click());
      const a4 = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]')).find((option) => option.textContent === "A4")!;
      await act(async () => a4.click());
      expect(readEditorPreferences().paginationPaperSize).toBe("a4");
      const interval = host.querySelector<HTMLButtonElement>('#autosave-interval')!;
      await act(async () => interval.click());
      const thirtySeconds = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]')).find((option) => option.textContent === "30 seconds")!;
      await act(async () => thirtySeconds.click());
      expect(readEditorPreferences().autoSaveInterval).toBe(30000);
      await act(async () => host.querySelector<HTMLInputElement>('input[aria-label="Auto Save"]')!.click());
      expect(readEditorPreferences().autoSaveEnabled).toBe(false);
      expect(host.querySelector('#autosave-interval')).toBeNull();
      await act(async () => window.dispatchEvent(new Event("actone:back-pressed", { cancelable: true })));
      expect(onClose).toHaveBeenCalledOnce();
    } finally { await act(async () => root.unmount()); host.remove(); }
  });
});
