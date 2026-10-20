import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { ELEMENT_LABELS, type ElementFormat, type ElementKey, type PdfSettings } from "../../pdf/pdfSettings";
import { PdfOption } from "./PdfOption";
import { PdfSelectField } from "./PdfSelectField";

interface PdfFormattingOptionsProps {
  settings: PdfSettings;
  onChange: (settings: PdfSettings) => void;
}

export function PdfFormattingOptions({ settings, onChange }: PdfFormattingOptionsProps) {
  return (
    <div className="pdf-options-stack">
      <PdfSelectField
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
              <ToggleButtonGroup
                aria-label={`${label} styles`}
                size="small"
                value={(Object.keys(settings.elementFormats[key]) as (keyof ElementFormat)[]).filter(
                  (style) => settings.elementFormats[key][style]
                )}
                onChange={(_, values: string[]) =>
                  onChange({
                    ...settings,
                    elementFormats: {
                      ...settings.elementFormats,
                      [key]: {
                        bold: values.includes("bold"),
                        italic: values.includes("italic"),
                        underline: values.includes("underline"),
                      },
                    },
                  })
                }
              >
                {(["bold", "italic", "underline"] as const).map((style) => (
                  <ToggleButton
                    key={style}
                    value={style}
                    aria-label={`${label} ${style}`}
                    className={`pdf-style-toggle pdf-style-${style}`}
                  >
                    {style === "bold" ? "B" : style === "italic" ? "I" : "U"}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
