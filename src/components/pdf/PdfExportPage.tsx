import { useEffect, useMemo, useState } from "react";
import { Alert, CircularProgress } from "@mui/material";
import { Icon } from "../Icons";
import { defaultPdfSettings, validatePdfSettings, type PdfSettings } from "../../pdf/pdfSettings";
import { availablePdfFonts, detectScripts, SCRIPT_FONTS } from "../../pdf/scriptFonts";
import { PdfDocumentOptions } from "./PdfDocumentOptions";
import { PdfFormattingOptions } from "./PdfFormattingOptions";
import { PdfWatermarkOptions } from "./PdfWatermarkOptions";
import "../exportPage.css";
import "./pdfExport.css";

interface PdfExportPageProps {
  title: string;
  source: string;
  initialSettings: PdfSettings;
  onSettingsChange: (settings: PdfSettings) => void;
  onClose: () => void;
  onExport: (settings: PdfSettings, fileName: string) => Promise<boolean>;
}

const TABS = ["Document", "Formatting", "Watermarks"];

export function PdfExportPage({
  title,
  source,
  initialSettings,
  onSettingsChange,
  onClose,
  onExport,
}: PdfExportPageProps) {
  const scripts = useMemo(() => detectScripts(source), [source]);
  const [settings, setSettings] = useState(() => ({
    ...initialSettings,
    scriptFonts: {
      ...Object.fromEntries(scripts.map((script) => [script, SCRIPT_FONTS[script].fonts[0]])),
      ...initialSettings.scriptFonts,
    },
  }));
  const [tab, setTab] = useState(0);
  const [fileName, setFileName] = useState(title);
  const [systemFonts, setSystemFonts] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (scripts.length) {
      availablePdfFonts()
        .then((fonts) => {
          if (!cancelled) setSystemFonts(fonts);
        })
        .catch(() => {
          /* Bundled script fonts remain available offline. */
        });
    }
    return () => {
      cancelled = true;
    };
  }, [scripts]);

  function update(next: PdfSettings) {
    setSettings(next);
    onSettingsChange(next);
    setError("");
  }

  async function exportFile() {
    const validation = validatePdfSettings(settings);
    if (validation) {
      setError(validation);
      setTab(2);
      return;
    }
    setExporting(true);
    setError("");
    try {
      onSettingsChange(settings);
      if (await onExport(settings, fileName.trim() || title)) onClose();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="pdf-export-fullscreen" role="dialog" aria-modal="true" aria-labelledby="pdf-export-title">
      <header className="pdf-export-header">
        <button
          type="button"
          className="pdf-export-close-btn"
          aria-label="Close PDF export"
          disabled={exporting}
          onClick={onClose}
        >
          <Icon name="close" size={22} />
        </button>
        <div>
          <h1 id="pdf-export-title" className="pdf-export-title">
            Export PDF
          </h1>
          <p className="pdf-export-subtitle">
            {settings.paperSize === "a4" ? "A4" : "US Letter"} ·{" "}
            {settings.fontFamily === "courier-prime" ? "Courier Prime" : "Courier Prime Sans"}
          </p>
        </div>
      </header>

      {/* Static flex tab header that will never collapse in WebKit */}
      <nav className="pdf-tabs-bar" role="tablist" aria-label="PDF export options">
        {TABS.map((label, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={tab === index}
            id={`pdf-tab-${index}`}
            aria-controls={`pdf-panel-${index}`}
            disabled={exporting}
            className={`pdf-tab-btn${tab === index ? " active" : ""}`}
            onClick={() => setTab(index)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="pdf-export-content">
        <fieldset className="pdf-export-fieldset" disabled={exporting}>
          <div className="pdf-options-stack">
            {error && <Alert severity="error" role="alert" sx={{ borderRadius: "12px" }}>{error}</Alert>}

            <div role="tabpanel" id={`pdf-panel-${tab}`} aria-labelledby={`pdf-tab-${tab}`}>
              {tab === 0 && (
                <div className="pdf-options-stack">
                  <div className="pdf-input-card">
                    <label htmlFor="pdf-filename-field">PDF File Name</label>
                    <input
                      id="pdf-filename-field"
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      placeholder="Screenplay title"
                    />
                  </div>
                  <PdfDocumentOptions settings={settings} onChange={update} scripts={scripts} systemFonts={systemFonts} />
                </div>
              )}

              {tab === 1 && <PdfFormattingOptions settings={settings} onChange={update} />}

              {tab === 2 && (
                <PdfWatermarkOptions
                  settings={settings.watermarkSettings}
                  onChange={(watermarkSettings) => update({ ...settings, watermarkSettings })}
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => update(defaultPdfSettings())}
              disabled={exporting}
              className="pdf-reset-btn"
            >
              Reset PDF options
            </button>
          </div>
        </fieldset>
      </main>

      <footer className="pdf-export-footer">
        <button
          type="button"
          className="pdf-export-submit-btn"
          disabled={exporting}
          onClick={() => void exportFile()}
        >
          {exporting ? (
            <CircularProgress size={18} color="inherit" />
          ) : (
            <Icon name="file" size={20} />
          )}
          <span>{exporting ? "Creating PDF…" : "Export to PDF"}</span>
        </button>
        <span className="pdf-export-hint">
          {exporting
            ? "Preparing your screenplay. Keep this page open."
            : "Choose where to save after the PDF is ready."}
        </span>
      </footer>
    </div>
  );
}
