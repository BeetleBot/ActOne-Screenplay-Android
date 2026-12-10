import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppearanceProvider, initializeAppearance } from "./theme/AppearanceProvider";
import { App } from "./App";
import { initPreventZoom } from "./platform/preventZoom";
import "@excalidraw/excalidraw/index.css";
import "./index.css";
import "./editor/canvas/canvas.css";

window.EXCALIDRAW_ASSET_PATH = import.meta.env.DEV
  ? "/node_modules/@excalidraw/excalidraw/dist/prod/"
  : `${import.meta.env.BASE_URL}canvas-assets/`;

initializeAppearance();
initPreventZoom();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppearanceProvider>
      <App />
    </AppearanceProvider>
  </StrictMode>,
);
