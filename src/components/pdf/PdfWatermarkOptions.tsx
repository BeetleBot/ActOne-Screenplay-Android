import { useRef, useState } from "react";
import { Alert, Box, Typography } from "@mui/material";
import type { WatermarkSettings } from "../../pdf/pdfSettings";
import { watermarkImage } from "../../pdf/watermarkImage";
import { PdfOption } from "./PdfOption";
import { SelectField } from "../SelectField";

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
    return (
      <div className="pdf-opacity-control">
        <span className="pdf-section-note">
          Opacity · {settings[key]}%
        </span>
        <input
          className="pdf-opacity-slider"
          type="range"
          aria-label={`${label} opacity`}
          aria-valuetext={`${settings[key]}%`}
          value={settings[key]}
          min={10}
          max={100}
          step={5}
          onChange={(event) => change(key, event.currentTarget.valueAsNumber)}
        />
      </div>
    );
  }

  return (
    <div className="pdf-options-stack">
      <section>
        <PdfOption
          label="Header watermark"
          checked={settings.headerEnabled}
          onChange={(value) => change("headerEnabled", value)}
        />
        {settings.headerEnabled && (
          <div className="pdf-watermark-details">
            <div className="pdf-input-card">
              <label htmlFor="pdf-header-text">Header text</label>
              <textarea
                id="pdf-header-text"
                rows={2}
                value={settings.headerText}
                onChange={(e) => change("headerText", e.target.value)}
              />
            </div>
            {opacity("Header watermark", "headerOpacity")}
          </div>
        )}
      </section>

      <div className="pdf-section-divider" role="separator" />

      <section>
        <PdfOption
          label="Footer watermark"
          checked={settings.footerEnabled}
          onChange={(value) => change("footerEnabled", value)}
        />
        {settings.footerEnabled && (
          <div className="pdf-watermark-details">
            <div className="pdf-input-card">
              <label htmlFor="pdf-footer-text">Footer text</label>
              <textarea
                id="pdf-footer-text"
                rows={2}
                value={settings.footerText}
                onChange={(e) => change("footerText", e.target.value)}
              />
            </div>
            {opacity("Footer watermark", "footerOpacity")}
          </div>
        )}
      </section>

      <div className="pdf-section-divider" role="separator" />

      <section>
        <PdfOption
          label="Center watermark (diagonal)"
          checked={settings.centerEnabled}
          onChange={(value) => change("centerEnabled", value)}
        />
        {settings.centerEnabled && (
          <div className="pdf-watermark-details">
            <SelectField
              id="pdf-center-type-select"
              label="Watermark type"
              value={settings.centerType}
              options={[
                { value: "text", label: "Text" },
                { value: "image", label: "Image" },
              ]}
              onChange={(value) => change("centerType", value as "text" | "image")}
            />

            {settings.centerType === "text" ? (
              <div className="pdf-input-card">
                <label htmlFor="pdf-center-text">Center text</label>
                <input
                  id="pdf-center-text"
                  type="text"
                  value={settings.centerText}
                  onChange={(e) => change("centerText", e.target.value)}
                />
              </div>
            ) : (
              <>
                <input
                  ref={input}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                  hidden
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    setLoading(true);
                    setError("");
                    try {
                      const data = await watermarkImage(file);
                      onChange({
                        ...settings,
                        centerImageData: data,
                        centerImageName: file.name,
                        centerImagePath: "",
                      });
                    } catch (problem) {
                      setError(problem instanceof Error ? problem.message : "Unable to read this image.");
                    } finally {
                      setLoading(false);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => input.current?.click()}
                  className="pdf-image-select-btn"
                >
                  {loading
                    ? "Reading image…"
                    : settings.centerImageData
                    ? "Replace watermark image"
                    : "Choose watermark image"}
                </button>
                {settings.centerImageData && (
                  <Box>
                    <Box
                      component="img"
                      src={settings.centerImageData}
                      alt="Watermark preview"
                      sx={{
                        display: "block",
                        maxWidth: "100%",
                        maxHeight: 140,
                        mx: "auto",
                        filter: settings.centerGrayscale ? "grayscale(1)" : "none",
                        opacity: settings.centerOpacity / 100,
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{ display: "block", textAlign: "center", overflowWrap: "anywhere", mt: 1 }}
                    >
                      {settings.centerImageName}
                    </Typography>
                  </Box>
                )}
                {settings.centerImagePath && !settings.centerImageData && (
                  <Alert severity="info" sx={{ borderRadius: "10px" }}>
                    Choose this image again to use it on this device.
                  </Alert>
                )}
                {error && <Alert severity="error" sx={{ borderRadius: "10px" }}>{error}</Alert>}
                <PdfOption
                  label="Convert image to grayscale"
                  checked={settings.centerGrayscale}
                  onChange={(value) => change("centerGrayscale", value)}
                />
              </>
            )}
            {opacity("Center watermark", "centerOpacity")}
          </div>
        )}
      </section>
    </div>
  );
}
