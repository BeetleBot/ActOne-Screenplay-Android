import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { pdfPreviewServer } from "./pdfPreviewServer";

export default defineConfig({
  plugins: [react(), pdfPreviewServer()],
  server: { watch: { ignored: ["**/src-tauri/**", "**/.android-tools/**"] } },
  test: { environment: "jsdom" },
});
