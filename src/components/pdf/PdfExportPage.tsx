import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, CircularProgress, Dialog, IconButton, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import { Icon } from "../Icons";
import { defaultPdfSettings, validatePdfSettings, type PdfSettings } from "../../pdf/pdfSettings";
import { availablePdfFonts, detectScripts, SCRIPT_FONTS } from "../../pdf/scriptFonts";
import { PdfDocumentOptions } from "./PdfDocumentOptions";
import { PdfFormattingOptions } from "./PdfFormattingOptions";
import { PdfWatermarkOptions } from "./PdfWatermarkOptions";

interface PdfExportPageProps {
  title: string;
  source: string;
  initialSettings: PdfSettings;
  onSettingsChange: (settings: PdfSettings) => void;
  onClose: () => void;
  onExport: (settings: PdfSettings, fileName: string) => Promise<boolean>;
}

export function PdfExportPage({ title, source, initialSettings, onSettingsChange, onClose, onExport }: PdfExportPageProps) {
  const scripts = useMemo(() => detectScripts(source), [source]);
  const [settings, setSettings] = useState(() => ({ ...initialSettings, scriptFonts: {
    ...Object.fromEntries(scripts.map((script) => [script, SCRIPT_FONTS[script].fonts[0]])), ...initialSettings.scriptFonts,
  } }));
  const [tab, setTab] = useState(0);
  const [fileName, setFileName] = useState(title);
  const [systemFonts, setSystemFonts] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (scripts.length) availablePdfFonts().then((fonts) => {
      if (!cancelled) setSystemFonts(fonts);
    }).catch(() => { /* Bundled script fonts remain available offline. */ });
    return () => { cancelled = true; };
  }, [scripts]);
  function update(next: PdfSettings) {
    setSettings(next); onSettingsChange(next); setError("");
  }
  async function exportFile() {
    const validation = validatePdfSettings(settings);
    if (validation) { setError(validation); setTab(2); return; }
    setExporting(true); setError("");
    try {
      onSettingsChange(settings);
      if (await onExport(settings, fileName.trim() || title)) onClose();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally { setExporting(false); }
  }
  return <Dialog open fullScreen onClose={() => { if (!exporting) onClose(); }} aria-labelledby="pdf-export-title"
    slotProps={{ paper: { sx: { bgcolor: "background.default", height: "var(--app-height, 100dvh)", m: 0 } } }}>
    <Box component="header" sx={{ pt: "max(10px, env(safe-area-inset-top))", px: 2, pb: 1,
      display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: 1, borderColor: "divider" }}>
      <Box><Typography id="pdf-export-title" component="h1" sx={{ fontSize: 20, fontWeight: 700 }}>Export PDF</Typography>
        <Typography variant="caption" color="text.secondary">{settings.paperSize === "a4" ? "A4" : "US Letter"} · {settings.fontFamily === "courier-prime" ? "Courier Prime" : "Courier Prime Sans"}</Typography>
      </Box>
      <IconButton aria-label="Close PDF export" disabled={exporting} onClick={onClose} sx={{ width: 48, height: 48 }}><Icon name="close" /></IconButton>
    </Box>
    <Tabs value={tab} onChange={(_, value: number) => { setTab(value); }} variant="fullWidth" aria-label="PDF export options"
      sx={{ flexShrink: 0, borderBottom: 1, borderColor: "divider", "& .MuiTab-root": { minHeight: 52, px: 1, fontSize: 13 } }}>
      {["Document", "Formatting", "Watermarks"].map((label, index) => <Tab key={label} label={label} id={`pdf-tab-${index}`} aria-controls={`pdf-panel-${index}`} disabled={exporting} />)}
    </Tabs>
    <Box sx={{ flex: 1, minHeight: 0, overflow: "auto", overscrollBehavior: "contain" }}>
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 680, mx: "auto" }}>
        <fieldset disabled={exporting} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <Stack spacing={3}>
            {error && <Alert severity="error" role="alert">{error}</Alert>}
            <Box role="tabpanel" id={`pdf-panel-${tab}`} aria-labelledby={`pdf-tab-${tab}`}>
              {tab === 0 && <Stack spacing={3}>
                <TextField label="PDF file name" value={fileName} onChange={(event) => setFileName(event.target.value)} fullWidth helperText="Saved as a .pdf file" />
                <PdfDocumentOptions settings={settings} onChange={update} scripts={scripts} systemFonts={systemFonts} />
              </Stack>}
              {tab === 1 && <PdfFormattingOptions settings={settings} onChange={update} />}
              {tab === 2 && <PdfWatermarkOptions settings={settings.watermarkSettings} onChange={(watermarkSettings) => update({ ...settings, watermarkSettings })} />}
            </Box>
            <Button onClick={() => update(defaultPdfSettings())} disabled={exporting} sx={{ alignSelf: "flex-start" }}>Reset PDF options</Button>
          </Stack>
        </fieldset>
      </Box>
    </Box>
    <Box component="footer" sx={{ px: 2, pt: 1.5, pb: "max(16px, env(safe-area-inset-bottom))", borderTop: 1, borderColor: "divider", bgcolor: "background.paper" }}>
      <Button fullWidth variant="contained" disabled={exporting} onClick={() => void exportFile()}
        startIcon={exporting ? <CircularProgress size={18} color="inherit" /> : <Icon name="file" size={20} />}
        sx={{ minHeight: 52, maxWidth: 632, display: "flex", mx: "auto" }}>
        {exporting ? "Creating PDF…" : "Export to PDF"}
      </Button>
      <Typography role="status" variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center", mt: 1 }}>
        {exporting ? "Preparing your screenplay. Keep this page open." : "Choose where to save after the PDF is ready."}
      </Typography>
    </Box>
  </Dialog>;
}
