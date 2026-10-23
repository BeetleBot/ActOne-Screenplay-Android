import { useEffect, useMemo, useState } from "react";
import { Alert } from "@mui/material";
import { defaultPdfSettings, validatePdfSettings, type PdfSettings } from "../../pdf/pdfSettings";
import { availablePdfFonts, detectScripts, SCRIPT_FONTS } from "../../pdf/scriptFonts";
import { PdfDocumentOptions } from "./PdfDocumentOptions";
import { PdfFormattingOptions } from "./PdfFormattingOptions";
import { PdfWatermarkOptions } from "./PdfWatermarkOptions";
import { ButtonActionDock } from "../ActionDock";
import "../exportPage.css";
import "./pdfExport.css";

interface PdfExportPageProps {
  prose?: boolean;
  title: string;
  source: string;
  initialSettings: PdfSettings;
  onSettingsChange: (settings: PdfSettings) => void;
  onClose?: () => void;
  onExport: (settings: PdfSettings, fileName: string) => Promise<boolean>;
}



export function PdfExportPage({
  prose = false,
  title,
  source,
  initialSettings,
  onSettingsChange,
  onExport,
}: PdfExportPageProps) {
  const TABS = prose ? ["Document", "Watermarks"] : ["Document", "Formatting", "Watermarks"];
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
  const [exportSuccess, setExportSuccess] = useState(false);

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
      setTab(prose ? 1 : 2);
      return;
    }
    setExporting(true);
    setError("");
    try {
      onSettingsChange(settings);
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
    <div className="pdf-export-fullscreen" role="dialog" aria-modal="true" aria-labelledby="pdf-export-title">
      <header className="pdf-export-header">
        <div>
          <h1 id="pdf-export-title" className="pdf-export-title">
            Export PDF
          </h1>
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
                  <PdfDocumentOptions prose={prose} settings={settings} onChange={update} scripts={scripts} systemFonts={systemFonts} />
                </div>
              )}

              {!prose && tab === 1 && <PdfFormattingOptions settings={settings} onChange={update} />}

              {tab === (prose ? 1 : 2) && (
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

      <ButtonActionDock
        label="Export to PDF"
        loadingLabel="Exporting…"
        successLabel="Export Successful"
        isLoading={exporting}
        isSuccess={exportSuccess}
        onClick={() => void exportFile()}
      />
    </div>
  );
}
