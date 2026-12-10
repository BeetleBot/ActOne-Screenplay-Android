import type { PdfSettings } from "../../pdf/pdfSettings";
import { DEFAULT_PROSE_EXPORT_STYLE, PROSE_EXPORT_STYLES } from "../../constants/proseExportStyles";
import { SCRIPT_FONTS } from "../../pdf/scriptFonts";
import { PdfOption } from "./PdfOption";
import { SelectField } from "../SelectField";

interface PdfDocumentOptionsProps {
  prose?: boolean;
  settings: PdfSettings;
  onChange: (settings: PdfSettings) => void;
  scripts: string[];
  systemFonts: string[];
}

export function PdfDocumentOptions({ prose = false, settings, onChange, scripts, systemFonts }: PdfDocumentOptionsProps) {
  function change<K extends keyof PdfSettings>(key: K, value: PdfSettings[K]) {
    onChange({ ...settings, [key]: value });
  }

  const options = [
    ["exportTitlePage", "Include title page"],
    ["exportSceneColors", "Export scene colors"],
    ["exportSections", "Section headings (#)"],
    ["exportSynopses", "Include synopses (=)"],
    ["scenePageBreaks", "Start each scene on a new page"],
  ] as const;

  return (
    <div className="pdf-options-stack">
      <SelectField
        id="pdf-pagesize-select"
        label="Page size"
        value={settings.paperSize}
        options={[
          { value: "a4", label: "A4 · 210 × 297 mm" },
          { value: "letter", label: "US Letter · 8.5 × 11 in" },
        ]}
        onChange={(value) => change("paperSize", value as PdfSettings["paperSize"])}
      />

      {prose ? (
        <>
          <SelectField
            id="pdf-prosestyle-select"
            label="Export style"
            value={settings.proseStyle || DEFAULT_PROSE_EXPORT_STYLE}
            options={PROSE_EXPORT_STYLES.map((style) => ({
              value: style.id,
              label: `${style.name} · ${style.font}`,
            }))}
            onChange={(value) => change("proseStyle", value)}
          />
          <span className="pdf-section-note">
            {(PROSE_EXPORT_STYLES.find((s) => s.id === (settings.proseStyle || DEFAULT_PROSE_EXPORT_STYLE)) ?? PROSE_EXPORT_STYLES[0]).description}
          </span>
        </>
      ) : (
        <SelectField
          id="pdf-fontfamily-select"
          label="Screenplay font"
          value={settings.fontFamily}
          options={[
            { value: "courier-prime", label: "Courier Prime" },
            { value: "courier-prime-sans", label: "Courier Prime Sans" },
          ]}
          onChange={(value) => change("fontFamily", value as PdfSettings["fontFamily"])}
        />
      )}

      <div className="pdf-section-divider" role="separator" />

      {!prose && <section>
        <span className="screenplay-export-section-label">Page options</span>
        <div className="pdf-option-list">
          {options.map(([key, label]) => (
            <PdfOption
              key={key}
              label={label}
              checked={settings[key]}
              onChange={(value) => change(key, value)}
            />
          ))}
        </div>
      </section>}

      {scripts.length > 0 && (
        <>
          <div className="pdf-section-divider" role="separator" />
          <section>
            <span className="screenplay-export-section-label">Script fonts</span>
            <span className="pdf-section-note">
              Choose a bundled font or font installed on this device.
            </span>
            {scripts.map((script) => {
              const info = SCRIPT_FONTS[script];
              const selected = settings.scriptFonts[script] || info.fonts[0];
              const available = [...new Set([...info.fonts, selected, ...systemFonts])];
              return (
                <SelectField
                  key={script}
                  id={`pdf-script-font-${script}`}
                  label={`${info.label} font`}
                  value={selected}
                  options={available.map((font) => ({ value: font, label: font }))}
                  onChange={(value) => change("scriptFonts", { ...settings.scriptFonts, [script]: value })}
                />
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
