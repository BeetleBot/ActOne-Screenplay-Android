import { ELEMENT_LABELS, type ElementKey, type PdfSettings } from "../../pdf/pdfSettings";
import { PdfOption } from "./PdfOption";
import { SelectField } from "../SelectField";

interface PdfFormattingOptionsProps {
  settings: PdfSettings;
  onChange: (settings: PdfSettings) => void;
}

export function PdfFormattingOptions({ settings, onChange }: PdfFormattingOptionsProps) {
  return (
    <div className="pdf-options-stack">
      <SelectField
        id="pdf-scenenumbers-select"
        label="Scene numbers"
        value={settings.sceneNumberMode}
        options={[
          { value: "off", label: "No scene numbers" },
          { value: "left_side", label: "Left side only" },
          { value: "mirror", label: "Both sides (mirrored)" },
        ]}
        onChange={(value) => onChange({ ...settings, sceneNumberMode: value as PdfSettings["sceneNumberMode"] })}
      />

      <PdfOption
        label="Automatic character (CONT’D)"
        checked={settings.autoContd}
        onChange={(autoContd) => onChange({ ...settings, autoContd })}
      />

      <div className="pdf-section-divider" role="separator" />

      <section>
        <span className="screenplay-export-section-label">
          Element styles
        </span>
        <div className="pdf-option-list">
          {(Object.entries(ELEMENT_LABELS) as [ElementKey, string][]).map(([key, label]) => (
            <div
              key={key}
              className="screenplay-option-row pdf-element-style-row"
            >
              <span className="screenplay-option-label">{label}</span>
              <div className="pdf-style-toggles" role="group" aria-label={`${label} styles`}>
                {(["bold", "italic", "underline"] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    aria-label={`${label} ${style}`}
                    aria-pressed={settings.elementFormats[key][style]}
                    className={`pdf-style-toggle pdf-style-${style}`}
                    onClick={() => onChange({
                      ...settings,
                      elementFormats: {
                        ...settings.elementFormats,
                        [key]: { ...settings.elementFormats[key], [style]: !settings.elementFormats[key][style] },
                      },
                    })}
                  >
                    {style === "bold" ? "B" : style === "italic" ? "I" : "U"}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
