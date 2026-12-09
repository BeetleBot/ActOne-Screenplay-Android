import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "@mui/material";
import { defaultPdfSettings, validatePdfSettings, type PdfSettings } from "../../pdf/pdfSettings";
import { availablePdfFonts, detectScripts, SCRIPT_FONTS } from "../../pdf/scriptFonts";
import { PdfDocumentOptions } from "./PdfDocumentOptions";
import { PdfFormattingOptions } from "./PdfFormattingOptions";
import { PdfWatermarkOptions } from "./PdfWatermarkOptions";
import { DockButton, DockSurface } from "../ActionDock";
import "../exportPage.css";
import "./pdfExport.css";

import { PdfPreview } from "./PdfPreview";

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
  const [operation, setOperation] = useState<"preview" | "export" | null>(null);
  const [preview, setPreview] = useState<Uint8Array | null>(null);
  const exportTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const busy = operation !== null;
  const previewButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const closePreview = useCallback(() => {
    restoreFocus.current = true;
    setPreview(null);
  }, []);

  useEffect(() => {
    if (!preview && restoreFocus.current) {
      previewButton.current?.focus();
      restoreFocus.current = false;
    }
  }, [preview]);

  useEffect(() => () => clearTimeout(exportTimer.current), []);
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

  async function run(action: "preview" | "export") {
    const validation = validatePdfSettings(settings);
    if (validation) {
      setError(validation);
      setTab(prose ? 1 : 2);
      return;
    }
    setOperation(action);
    setError("");
    try {
      if (action === "preview") {
        const { screenplayPdf } = await import("../../pdf/exportPdf");
        setPreview(await screenplayPdf(source, settings, prose));
        return;
      }
      onSettingsChange(settings);
      const saved = await onExport(settings, fileName.trim() || title);
      if (saved) {
        setExportSuccess(true);
        exportTimer.current = setTimeout(() => {
          setExportSuccess(false);
        }, 3000);
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setOperation(null);
    }
  }

  if (preview) return <PdfPreview bytes={preview} onClose={closePreview} />;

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
            disabled={busy}
            className={`pdf-tab-btn${tab === index ? " active" : ""}`}
            onClick={() => setTab(index)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="pdf-export-content">
        <fieldset className="pdf-export-fieldset" disabled={busy}>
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
              disabled={busy}
              className="pdf-reset-btn"
            >
              Reset PDF options
            </button>
          </div>
        </fieldset>
      </main>

      <DockSurface className="pdf-export-actions" label="PDF actions" scrollTarget=".pdf-export-content">
        <DockButton ref={previewButton} disabled={busy} aria-busy={operation === "preview"}
          label={operation === "preview" ? "Preparing preview…" : "Preview PDF"}
          onClick={() => void run("preview")}>
          {operation === "preview" ? "Preparing preview…" : "Preview PDF"}
        </DockButton>
        <DockButton tone="primary" disabled={busy || exportSuccess} aria-busy={operation === "export"}
          label={operation === "export" ? "Exporting…" : exportSuccess ? "Export successful" : "Export PDF"}
          onClick={() => void run("export")}>
          {operation === "export" ? "Exporting…" : exportSuccess ? "Export successful" : "Export PDF"}
        </DockButton>
      </DockSurface>
    </div>
  );
}
