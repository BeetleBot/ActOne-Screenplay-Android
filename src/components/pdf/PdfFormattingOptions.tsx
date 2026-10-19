import { Box, Divider, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { ELEMENT_LABELS, type ElementFormat, type ElementKey, type PdfSettings } from "../../pdf/pdfSettings";
import { PdfOption } from "./PdfOption";

interface PdfFormattingOptionsProps {
  settings: PdfSettings;
  onChange: (settings: PdfSettings) => void;
}

export function PdfFormattingOptions({ settings, onChange }: PdfFormattingOptionsProps) {
  return <Stack spacing={3}>
    <TextField select label="Scene numbers" value={settings.sceneNumberMode}
      onChange={(event) => onChange({ ...settings, sceneNumberMode: event.target.value as PdfSettings["sceneNumberMode"] })}>
      <MenuItem value="off">No scene numbers</MenuItem>
      <MenuItem value="left_side">Left side only</MenuItem>
      <MenuItem value="mirror">Both sides (mirrored)</MenuItem>
    </TextField>
    <PdfOption label="Automatic character (CONT’D)" checked={settings.autoContd}
      onChange={(autoContd) => onChange({ ...settings, autoContd })} />
    <Divider />
    <Box>
      <Typography component="h2" variant="subtitle2" sx={{ mb: 1 }}>Element styles</Typography>
      {(Object.entries(ELEMENT_LABELS) as [ElementKey, string][]).map(([key, label]) => <Box key={key}
        sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, minHeight: 60 }}>
        <Typography sx={{ fontSize: 14 }}>{label}</Typography>
        <ToggleButtonGroup aria-label={`${label} styles`} size="small"
          value={(Object.keys(settings.elementFormats[key]) as (keyof ElementFormat)[]).filter((style) => settings.elementFormats[key][style])}
          onChange={(_, values: string[]) => onChange({ ...settings, elementFormats: {
            ...settings.elementFormats, [key]: {
              bold: values.includes("bold"), italic: values.includes("italic"), underline: values.includes("underline"),
            },
          } })}>
          {(["bold", "italic", "underline"] as const).map((style) => <ToggleButton
            key={style} value={style} aria-label={`${label} ${style}`} sx={{ minWidth: 44, height: 44,
              fontWeight: style === "bold" ? 800 : 500, fontStyle: style === "italic" ? "italic" : "normal",
              textDecoration: style === "underline" ? "underline" : "none" }}>
            {style === "bold" ? "B" : style === "italic" ? "I" : "U"}
          </ToggleButton>)}
        </ToggleButtonGroup>
      </Box>)}
    </Box>
  </Stack>;
}
