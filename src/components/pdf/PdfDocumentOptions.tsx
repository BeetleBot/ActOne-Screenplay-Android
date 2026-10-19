import { Autocomplete, Box, Divider, MenuItem, Stack, TextField, Typography } from "@mui/material";
import type { PdfSettings } from "../../pdf/pdfSettings";
import { SCRIPT_FONTS } from "../../pdf/scriptFonts";
import { PdfOption } from "./PdfOption";

interface PdfDocumentOptionsProps {
  settings: PdfSettings;
  onChange: (settings: PdfSettings) => void;
  scripts: string[];
  systemFonts: string[];
}

export function PdfDocumentOptions({ settings, onChange, scripts, systemFonts }: PdfDocumentOptionsProps) {
  function change<K extends keyof PdfSettings>(key: K, value: PdfSettings[K]) {
    onChange({ ...settings, [key]: value });
  }
  const options = [
    ["exportTitlePage", "Include title page"], ["exportSceneColors", "Export scene colors"],
    ["exportSections", "Section headings (#)"], ["exportSynopses", "Include synopses (=)"],
    ["scenePageBreaks", "Start each scene on a new page"],
  ] as const;
  return <Stack spacing={3}>
    <Stack spacing={2}>
      <Typography component="h2" variant="subtitle2">Paper & type</Typography>
      <TextField select fullWidth label="Page size" value={settings.paperSize}
        onChange={(event) => change("paperSize", event.target.value as PdfSettings["paperSize"])}>
        <MenuItem value="a4">A4 · 210 × 297 mm</MenuItem>
        <MenuItem value="letter">US Letter · 8.5 × 11 in</MenuItem>
      </TextField>
      <TextField select fullWidth label="Screenplay font" value={settings.fontFamily}
        onChange={(event) => change("fontFamily", event.target.value as PdfSettings["fontFamily"])}>
        <MenuItem value="courier-prime">Courier Prime</MenuItem>
        <MenuItem value="courier-prime-sans">Courier Prime Sans</MenuItem>
      </TextField>
    </Stack>
    <Divider />
    <Box>
      <Typography component="h2" variant="subtitle2">Page options</Typography>
      {options.map(([key, label]) => <PdfOption key={key} label={label}
        checked={settings[key]} onChange={(value) => change(key, value)} />)}
    </Box>
    {scripts.length > 0 && <>
      <Divider />
      <Stack spacing={2}>
        <Typography component="h2" variant="subtitle2">Script fonts</Typography>
        <Typography variant="body2" color="text.secondary">Choose a bundled font or search fonts installed on this device.</Typography>
        {scripts.map((script) => {
          const info = SCRIPT_FONTS[script];
          const selected = settings.scriptFonts[script] || info.fonts[0];
          return <Autocomplete key={script} disableClearable value={selected}
            options={[...new Set([...info.fonts, selected, ...systemFonts])]}
            onChange={(_, value) => change("scriptFonts", { ...settings.scriptFonts, [script]: value })}
            renderInput={(params) => <TextField {...params} label={`${info.label} font`} />}
          />;
        })}
      </Stack>
    </>}
  </Stack>;
}
