import { cpSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { pdfPreviewServer } from "./pdfPreviewServer";

export default defineConfig({
  plugins: [
    react(),
    pdfPreviewServer(),
    {
      name: "bundle-canvas-fonts",
      apply: "build",
      writeBundle(options) {
        if (!options.dir) return;
        cpSync(resolve("node_modules/@excalidraw/excalidraw/dist/prod/fonts"),
          resolve(options.dir, "canvas-assets/fonts"), { recursive: true });
      },
    },
  ],
  server: { watch: { ignored: ["**/src-tauri/**", "**/.android-tools/**"] } },
  test: { environment: "jsdom" },
});
