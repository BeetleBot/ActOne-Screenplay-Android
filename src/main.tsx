import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppearanceProvider, initializeAppearance } from "./theme/AppearanceProvider";
import { App } from "./App";
import { initPreventZoom } from "./platform/preventZoom";
import "./index.css";

initializeAppearance();
initPreventZoom();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppearanceProvider>
      <App />
    </AppearanceProvider>
  </StrictMode>,
);
