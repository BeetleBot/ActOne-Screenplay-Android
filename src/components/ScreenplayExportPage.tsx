import { useState } from "react";
import { Alert } from "@mui/material";
import { ToggleSwitch } from "./ToggleSwitch";
import { ButtonActionDock } from "./ActionDock";
import type { ScreenplayExportSettings, ScreenplayFormat } from "../screenplay/screenplayTransfer";
import "./exportPage.css";
import "./screenplayExport.css";

interface ScreenplayExportPageProps {
  title: string;
  onClose?: () => void;
  onExport: (settings: ScreenplayExportSettings, fileName: string) => Promise<boolean>;
}

const formats: { id: ScreenplayFormat; label: string; description: string }[] = [
  { id: "fountain", label: "Fountain", description: "Plain screenplay text (.fountain)" },
  { id: "fdx", label: "Final Draft", description: "Final Draft screenplay (.fdx)" },
  { id: "fadein", label: "Fade In", description: "Fade In project (.fadein)" },
];

export function ScreenplayExportPage({ title, onExport }: ScreenplayExportPageProps) {
  const [settings, setSettings] = useState<ScreenplayExportSettings>({
    format: "fountain",
    titlePage: true,
    sections: false,
    synopses: false,
  });
  const [fileName, setFileName] = useState(title);
  const [exporting, setExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [error, setError] = useState("");

  function update(patch: Partial<ScreenplayExportSettings>) {
    setSettings((value) => ({ ...value, ...patch }));
    setError("");
  }

  async function exportFile() {
    setExporting(true);
    setError("");
    try {
      const saved = await onExport(settings, fileName.trim() || title);
      if (saved) {
        setExportSuccess(true);
        setTimeout(() => {
          setExportSuccess(false);
        }, 3000);
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="screenplay-export-fullscreen" role="dialog" aria-modal="true" aria-labelledby="screenplay-export-title">
      <header className="screenplay-export-header">
        <div>
          <h1 id="screenplay-export-title" className="screenplay-export-title">
            Export Screenplay
          </h1>
        </div>
      </header>

      <main className="screenplay-export-body">
        <span className="screenplay-export-section-label">Format</span>
        <div className="screenplay-export-formats" role="radiogroup" aria-label="Export format">
          {formats.map((format) => {
            const isSelected = settings.format === format.id;
            return (
              <button
                key={format.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`format-card${isSelected ? " selected" : ""}`}
                disabled={exporting}
                onClick={() => update({ format: format.id })}
              >
                <div className="format-card-left">
                  <div className="format-radio-indicator">
                    {isSelected && <div className="format-radio-dot" />}
                  </div>
                  <div className="format-card-info">
                    <span className="format-card-label">{format.label}</span>
                    <span className="format-card-desc">{format.description}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <span className="screenplay-export-section-label">Options</span>
        <label className="screenplay-option-row">
          <span className="screenplay-option-label">Include title page</span>
          <ToggleSwitch label="Include title page" checked={settings.titlePage} disabled={exporting} onChange={(checked) => update({ titlePage: checked })} />
        </label>

        {settings.format === "fountain" && (
          <>
            <label className="screenplay-option-row">
              <span className="screenplay-option-label">Section headings (#)</span>
              <ToggleSwitch label="Section headings (#)" checked={settings.sections} disabled={exporting} onChange={(checked) => update({ sections: checked })} />
            </label>
            <label className="screenplay-option-row">
              <span className="screenplay-option-label">Synopses (=)</span>
              <ToggleSwitch label="Synopses (=)" checked={settings.synopses} disabled={exporting} onChange={(checked) => update({ synopses: checked })} />
            </label>
          </>
        )}

        <div className="screenplay-input-container">
          <label htmlFor="screenplay-filename-input" className="screenplay-input-label">
            File name
          </label>
          <input
            id="screenplay-filename-input"
            type="text"
            className="screenplay-input-field"
            value={fileName}
            disabled={exporting}
            onChange={(e) => setFileName(e.target.value)}
          />
        </div>

        {error && (
          <Alert severity="error" sx={{ mt: 2, borderRadius: "12px" }}>
            {error}
          </Alert>
        )}
      </main>

      <ButtonActionDock
        scrollTarget=".screenplay-export-body"
        label={`Export ${formats.find((format) => format.id === settings.format)?.label}`}
        loadingLabel="Exporting…"
        successLabel="Export Successful"
        isLoading={exporting}
        isSuccess={exportSuccess}
        onClick={() => void exportFile()}
      />
    </div>
  );
}

