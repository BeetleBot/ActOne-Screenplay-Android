import { useEffect, useId, useRef } from "react";
import { Icon } from "../Icons";
import { Switch } from "@mui/material";
import type { EditorPreferences } from "./editorPreferences";
import { SelectField } from "../SelectField";
import { useAppearance } from "../../theme/AppearanceProvider";
import "./settingsPage.css";

interface SettingsPageProps {
  onClose: () => void;
  preferences: EditorPreferences;
  onChange: (patch: Partial<EditorPreferences>) => void;
}

export function SettingsPage({ onClose, preferences, onChange }: SettingsPageProps) {
  const titleId = useId();
  const backRef = useRef<HTMLButtonElement>(null);
  const appearance = useAppearance();
  const toggle = (key: keyof Pick<EditorPreferences, "autoSaveEnabled" | "autocompleteEnabled" | "smartQuotesEnabled" | "matchParenthesesEnabled" | "autoContdEnabled" | "hideMarkup" | "lineFocusEnabled" | "structureLinesEnabled">, label: string) =>
    <label className="settings-row" key={key}><span>{label}</span><Switch checked={preferences[key]} onChange={(_, checked) => onChange({ [key]: checked })} slotProps={{ input: { "aria-label": label } }} /></label>;

  useEffect(() => { backRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const back = (event: Event) => { event.preventDefault(); onClose(); };
    window.addEventListener("actone:back-pressed", back);
    return () => window.removeEventListener("actone:back-pressed", back);
  }, [onClose]);

  return <div className="settings-page" role="dialog" aria-modal="true" aria-labelledby={titleId}>
    <header className="settings-page-header">
      <button ref={backRef} type="button" className="settings-page-back" aria-label="Close Settings" onClick={onClose}>
        <Icon name="chevronLeft" size={22} />
      </button>
      <h1 id={titleId}>Settings</h1>
    </header>
    <div className="settings-page-body">
      <section className="settings-group" aria-labelledby={`${titleId}-appearance`}>
        <h2 id={`${titleId}-appearance`}>Appearance</h2>
        <div className="settings-segments" role="radiogroup" aria-label="Color mode">
          {(["auto", "light", "dark"] as const).map((mode) => <button type="button" role="radio" key={mode} aria-checked={appearance.mode === mode} onClick={() => appearance.updateAppearance({ mode })}>{mode === "auto" ? "Auto" : mode === "light" ? "Light" : "Dark"}</button>)}
        </div>
        <div className="settings-segments" role="radiogroup" aria-label="Theme family">
          {(["classic", "pitch", "material"] as const).map((family) => <button type="button" role="radio" key={family} aria-checked={appearance.family === family} onClick={() => appearance.updateAppearance({ family })}>{family === "classic" ? "Classic" : family === "pitch" ? "Pitch" : "Material"}</button>)}
        </div>
      </section>
      <section className="settings-group" aria-labelledby={`${titleId}-font`}>
        <h2 id={`${titleId}-font`}>Editor font</h2>
        <div className="settings-fonts" role="radiogroup" aria-label="Editor font">
          {([ ["courier-prime", "Courier Prime"], ["courier-prime-sans", "Courier Prime Sans"] ] as const).map(([value, label]) =>
            <button type="button" key={value} role="radio" aria-checked={preferences.fontFamily === value} className={`settings-font${preferences.fontFamily === value ? " selected" : ""}`} onClick={() => onChange({ fontFamily: value })}>
              <span className="settings-font-label">{label}<Icon name={preferences.fontFamily === value ? "checkCircle" : "circle"} size={18} /></span>
              <span className="settings-font-preview" style={{ fontFamily: `"${label}", var(--font-editor-indic), sans-serif` }}>INT. YOUR STORY - DAY</span>
            </button>)}
        </div>
      </section>
      <section className="settings-group" aria-labelledby={`${titleId}-save`}>
        <h2 id={`${titleId}-save`}>Saving</h2>
        {toggle("autoSaveEnabled", "Auto Save")}
        {preferences.autoSaveEnabled && <SelectField id="autosave-interval" label="Auto Save interval" value={String(preferences.autoSaveInterval)}
          options={[{ value: "30000", label: "30 seconds" }, { value: "60000", label: "1 minute" }, { value: "120000", label: "2 minutes" }, { value: "300000", label: "5 minutes" }]}
          onChange={(value) => onChange({ autoSaveInterval: Number(value) })} />}
      </section>
      <section className="settings-group" aria-labelledby={`${titleId}-editing`}>
        <h2 id={`${titleId}-editing`}>Editing</h2>
        {toggle("autocompleteEnabled", "Autocomplete")}
        {toggle("smartQuotesEnabled", "Smart Quotes")}
        {toggle("matchParenthesesEnabled", "Auto-match ( )")}
        {toggle("autoContdEnabled", "Auto (CONT'D)")}
      </section>
      <section className="settings-group" aria-labelledby={`${titleId}-display`}>
        <h2 id={`${titleId}-display`}>Display</h2>
        <SelectField id="rail-behaviour" label="Rail Behaviour" value={preferences.railBehaviour}
          options={[{ value: "scene", label: "Scene Based" }, { value: "page", label: "Page Based" }]}
          onChange={(value) => onChange({ railBehaviour: value as EditorPreferences["railBehaviour"] })} />
        <SelectField id="pagination-paper-size" label="Page number calculation" value={preferences.paginationPaperSize}
          options={[{ value: "letter", label: "US Letter" }, { value: "a4", label: "A4" }]}
          onChange={(value) => onChange({ paginationPaperSize: value as EditorPreferences["paginationPaperSize"] })} />
        <p className="settings-pagination-note">Paper size used for screenplay page numbers. Editor width and PDF export size stay independent.</p>
        {toggle("hideMarkup", "Hide Markup")}
        {toggle("structureLinesEnabled", "Show structure lines")}
        {toggle("lineFocusEnabled", "Line Focus")}
      </section>
    </div>
  </div>;
}
