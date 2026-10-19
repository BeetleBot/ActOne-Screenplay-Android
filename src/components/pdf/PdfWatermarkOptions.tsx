import { useRef, useState } from "react";
import { Alert, Box, Button, Divider, MenuItem, Slider, Stack, TextField, Typography } from "@mui/material";
import type { WatermarkSettings } from "../../pdf/pdfSettings";
import { watermarkImage } from "../../pdf/watermarkImage";
import { PdfOption } from "./PdfOption";

interface PdfWatermarkOptionsProps {
  settings: WatermarkSettings;
  onChange: (settings: WatermarkSettings) => void;
}

export function PdfWatermarkOptions({ settings, onChange }: PdfWatermarkOptionsProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  function change<K extends keyof WatermarkSettings>(key: K, value: WatermarkSettings[K]) {
    onChange({ ...settings, [key]: value });
  }
  function opacity(label: string, key: "headerOpacity" | "footerOpacity" | "centerOpacity") {
    return <Box>
      <Typography variant="body2" color="text.secondary">Opacity · {settings[key]}%</Typography>
      <Slider aria-label={`${label} opacity`} value={settings[key]} min={10} max={100} step={5}
        valueLabelDisplay="auto" valueLabelFormat={(value) => `${value}%`}
        onChange={(_, value) => change(key, value as number)} sx={{ width: "calc(100% - 20px)", ml: 1 }} />
    </Box>;
  }
  return <Stack spacing={2}>
    <Box>
      <PdfOption label="Header watermark" checked={settings.headerEnabled} onChange={(value) => change("headerEnabled", value)} />
      {settings.headerEnabled && <Stack spacing={2} sx={{ mt: 1 }}>
        <TextField label="Header text" fullWidth multiline value={settings.headerText} onChange={(event) => change("headerText", event.target.value)} />
        {opacity("Header watermark", "headerOpacity")}
      </Stack>}
    </Box>
    <Divider />
    <Box>
      <PdfOption label="Footer watermark" checked={settings.footerEnabled} onChange={(value) => change("footerEnabled", value)} />
      {settings.footerEnabled && <Stack spacing={2} sx={{ mt: 1 }}>
        <TextField label="Footer text" fullWidth multiline value={settings.footerText} onChange={(event) => change("footerText", event.target.value)} />
        {opacity("Footer watermark", "footerOpacity")}
      </Stack>}
    </Box>
    <Divider />
    <Box>
      <PdfOption label="Center watermark (diagonal)" checked={settings.centerEnabled} onChange={(value) => change("centerEnabled", value)} />
      {settings.centerEnabled && <Stack spacing={2} sx={{ mt: 1 }}>
        <TextField select label="Watermark type" value={settings.centerType}
          onChange={(event) => change("centerType", event.target.value as "text" | "image")}>
          <MenuItem value="text">Text</MenuItem><MenuItem value="image">Image</MenuItem>
        </TextField>
        {settings.centerType === "text" ? <TextField label="Center text" fullWidth value={settings.centerText}
          onChange={(event) => change("centerText", event.target.value)} /> : <>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" hidden
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setLoading(true); setError("");
              try {
                const data = await watermarkImage(file);
                onChange({ ...settings, centerImageData: data, centerImageName: file.name, centerImagePath: "" });
              } catch (problem) {
                setError(problem instanceof Error ? problem.message : "Unable to read this image.");
              } finally { setLoading(false); }
            }} />
          <Button variant="outlined" disabled={loading} onClick={() => input.current?.click()} sx={{ minHeight: 48 }}>
            {loading ? "Reading image…" : settings.centerImageData ? "Replace watermark image" : "Choose watermark image"}
          </Button>
          {settings.centerImageData && <Box>
            <Box component="img" src={settings.centerImageData} alt="Watermark preview"
              sx={{ display: "block", maxWidth: "100%", maxHeight: 140, mx: "auto",
                filter: settings.centerGrayscale ? "grayscale(1)" : "none", opacity: settings.centerOpacity / 100 }} />
            <Typography variant="caption" sx={{ display: "block", textAlign: "center", overflowWrap: "anywhere", mt: 1 }}>{settings.centerImageName}</Typography>
          </Box>}
          {settings.centerImagePath && !settings.centerImageData && <Alert severity="info">Choose this image again to use it on this device.</Alert>}
          {error && <Alert severity="error">{error}</Alert>}
          <PdfOption label="Convert image to grayscale" checked={settings.centerGrayscale} onChange={(value) => change("centerGrayscale", value)} />
        </>}
        {opacity("Center watermark", "centerOpacity")}
      </Stack>}
    </Box>
  </Stack>;
}
