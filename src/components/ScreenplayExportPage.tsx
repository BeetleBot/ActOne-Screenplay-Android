import { useState } from "react";
import {
  Alert, Box, Button, CircularProgress, Dialog, FormControlLabel,
  IconButton, Radio, RadioGroup, Switch, TextField, Typography,
} from "@mui/material";
import { Icon } from "./Icons";
import type { ScreenplayExportSettings, ScreenplayFormat } from "../screenplay/exportScreenplay";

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
    format: "fountain", titlePage: true, sections: false, synopses: false,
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

  return <Dialog open fullScreen onClose={() => { if (!exporting) onClose(); }}
    aria-labelledby="screenplay-export-title"
    slotProps={{ paper: { sx: { bgcolor: "background.default", height: "var(--app-height, 100dvh)", m: 0 } } }}>
    <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 1,
      px: 2, pt: "max(10px, env(safe-area-inset-top))", pb: 1, borderBottom: 1, borderColor: "divider" }}>
      <IconButton aria-label="Close export screenplay" onClick={onClose} disabled={exporting}>
        <Icon name="close" size={20} />
      </IconButton>
      <Box>
        <Typography id="screenplay-export-title" variant="h6" sx={{ fontWeight: 700 }}>Export Screenplay</Typography>
        <Typography variant="caption" color="text.secondary">{title}</Typography>
      </Box>
    </Box>

    <Box component="main" sx={{ flex: 1, overflowY: "auto", width: "100%", maxWidth: 640, mx: "auto", p: 2.5 }}>
      <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary", mb: 1.5 }}>FORMAT</Typography>
      <RadioGroup value={settings.format} onChange={(event) => update({ format: event.target.value as ScreenplayFormat })}>
        {formats.map((format) => <Box key={format.id} sx={{ bgcolor: "background.paper", border: 1,
          borderColor: settings.format === format.id ? "text.primary" : "divider", borderRadius: 2, mb: 1 }}>
          <FormControlLabel value={format.id} control={<Radio />} disabled={exporting}
            label={<Box><Typography sx={{ fontWeight: 600, fontSize: 14 }}>{format.label}</Typography>
              <Typography variant="caption" color="text.secondary">{format.description}</Typography></Box>}
            sx={{ m: 0, p: 1, width: "100%", minHeight: 62 }} />
        </Box>)}
      </RadioGroup>

      <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary", mt: 3, mb: 1 }}>OPTIONS</Typography>
      <FormControlLabel label="Include title page" labelPlacement="start" disabled={exporting}
        control={<Switch checked={settings.titlePage} onChange={(event) => update({ titlePage: event.target.checked })} />}
        sx={{ m: 0, width: "100%", minHeight: 56, justifyContent: "space-between" }} />
      {settings.format === "fountain" && <>
        <FormControlLabel label="Section headings (#)" labelPlacement="start" disabled={exporting}
          control={<Switch checked={settings.sections} onChange={(event) => update({ sections: event.target.checked })} />}
          sx={{ m: 0, width: "100%", minHeight: 56, justifyContent: "space-between" }} />
        <FormControlLabel label="Synopses (=)" labelPlacement="start" disabled={exporting}
          control={<Switch checked={settings.synopses} onChange={(event) => update({ synopses: event.target.checked })} />}
          sx={{ m: 0, width: "100%", minHeight: 56, justifyContent: "space-between" }} />
      </>}
      <TextField fullWidth label="File name" value={fileName} disabled={exporting}
        onChange={(event) => setFileName(event.target.value)} sx={{ mt: 3 }} />
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
    </Box>

    <Box component="footer" sx={{ px: 2, pt: 1.5, pb: "max(16px, env(safe-area-inset-bottom))",
      borderTop: 1, borderColor: "divider", bgcolor: "background.paper" }}>
      <Button fullWidth variant="contained" disabled={exporting} onClick={() => void exportFile()}
        startIcon={exporting ? <CircularProgress size={18} color="inherit" /> : <Icon name="file" size={20} />}
        sx={{ minHeight: 52, maxWidth: 632, display: "flex", mx: "auto" }}>
        {exporting ? "Exporting…" : `Export ${formats.find((format) => format.id === settings.format)?.label}`}
      </Button>
    </Box>
  </Dialog>;
}
