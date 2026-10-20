import { useState } from "react";
import { Alert, CircularProgress, Switch } from "@mui/material";
import { Icon } from "./Icons";
import type { ScreenplayExportSettings, ScreenplayFormat } from "../screenplay/screenplayTransfer";
import "./exportPage.css";
import "./screenplayExport.css";

interface ScreenplayExportPageProps {
  title: string;
  onClose: () => void;
  onExport: (settings: ScreenplayExportSettings, fileName: string) => Promise<boolean>;
}

const formats: { id: ScreenplayFormat; label: string; description: string }[] = [
  { id: "fountain", label: "Fountain", description: "Plain screenplay text (.fountain)" },
  { id: "fdx", label: "Final Draft", description: "Final Draft screenplay (.fdx)" },
  { id: "fadein", label: "Fade In", description: "Fade In project (.fadein)" },
];

export function ScreenplayExportPage({ title, onClose, onExport }: ScreenplayExportPageProps) {
  const [settings, setSettings] = useState<ScreenplayExportSettings>({
    format: "fountain",
    titlePage: true,
    sections: false,
    synopses: false,
  });
  const [fileName, setFileName] = useState(title);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  function update(patch: Partial<ScreenplayExportSettings>) {
    setSettings((value) => ({ ...value, ...patch }));
    setError("");
  }

  async function exportFile() {
    setExporting(true);
    setError("");
    try {
      if (await onExport(settings, fileName.trim() || title)) onClose();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="screenplay-export-fullscreen" role="dialog" aria-modal="true" aria-labelledby="screenplay-export-title">
      <header className="screenplay-export-header">
        <button
          type="button"
          className="screenplay-export-close-btn"
          aria-label="Close export screenplay"
          onClick={onClose}
          disabled={exporting}
        >
          <Icon name="close" size={22} />
        </button>
        <div>
          <h1 id="screenplay-export-title" className="screenplay-export-title">
            Export Screenplay
          </h1>
          <p className="screenplay-export-subtitle">{title}</p>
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
        <div className="screenplay-option-row">
          <span className="screenplay-option-label">Include title page</span>
          <Switch
            checked={settings.titlePage}
            disabled={exporting}
            onChange={(e) => update({ titlePage: e.target.checked })}
          />
        </div>

        {settings.format === "fountain" && (
          <>
            <div className="screenplay-option-row">
              <span className="screenplay-option-label">Section headings (#)</span>
              <Switch
                checked={settings.sections}
                disabled={exporting}
                onChange={(e) => update({ sections: e.target.checked })}
              />
            </div>
            <div className="screenplay-option-row">
              <span className="screenplay-option-label">Synopses (=)</span>
              <Switch
                checked={settings.synopses}
                disabled={exporting}
                onChange={(e) => update({ synopses: e.target.checked })}
              />
            </div>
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

      <footer className="screenplay-export-footer">
        <button
          type="button"
          className="screenplay-export-submit-btn"
          disabled={exporting}
          onClick={() => void exportFile()}
        >
          {exporting ? (
            <CircularProgress size={18} color="inherit" />
          ) : (
            <Icon name="file" size={20} />
          )}
          <span>
            {exporting
              ? "Exporting…"
              : `Export ${formats.find((format) => format.id === settings.format)?.label}`}
          </span>
        </button>
      </footer>
    </div>
  );
}

