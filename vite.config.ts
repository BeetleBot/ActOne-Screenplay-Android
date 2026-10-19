import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { pdfPreviewServer } from "./pdfPreviewServer";

export default defineConfig({
  plugins: [react(), pdfPreviewServer()],
  server: { watch: { ignored: ["**/src-tauri/**", "**/.android-tools/**"] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/@mui/") || id.includes("node_modules/@emotion/")) return "ui";
          if (id.includes("node_modules/@codemirror/") || id.includes("node_modules/@lezer/")) return "editor";
          if (id.includes("node_modules/react/") || id.includes("node_modules/react-dom/")) return "react";
        },
      },
    },
  },
  test: { environment: "jsdom" },
});
