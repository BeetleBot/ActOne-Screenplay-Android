import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { lightTheme } from "./theme/theme";
import { App } from "./App";
import { LaunchTransition } from "./components/LaunchTransition";
import { initPreventZoom } from "./platform/preventZoom";
import "./index.css";

initPreventZoom();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider theme={lightTheme}>
      <CssBaseline />
      <App />
      <LaunchTransition />
    </ThemeProvider>
  </StrictMode>,
);
