import { describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";

describe("Release Build and WebView Style Integrity", () => {
  it("enforces static CSS resets for WebView user-agent overrides in src/index.css", () => {
    const cssPath = path.resolve(__dirname, "../index.css");
    const css = fs.readFileSync(cssPath, "utf-8");

    // Critical SVG icon sizing resets so WebKit does not blow SVGs up to 100% width
    expect(css).toContain(".MuiSvgIcon-root");
    expect(css).toMatch(/svg\.MuiSvgIcon-root[\s\S]*?width:\s*1em\s*!important/);
    expect(css).toMatch(/svg\.MuiSvgIcon-root[\s\S]*?height:\s*1em\s*!important/);

    // Critical Radio / Checkbox SVG sizing resets
    expect(css).toContain(".MuiRadio-root svg");
    expect(css).toMatch(/\.MuiRadio-root svg[\s\S]*?width:\s*20px\s*!important/);

    // Critical Select dropdown arrow sizing resets
    expect(css).toContain(".MuiSelect-icon");
    expect(css).toMatch(/\.MuiSelect-icon[\s\S]*?position:\s*absolute\s*!important/);

    // Critical button resets so Android WebView does not apply grey native bevel borders to non-Mui buttons
    expect(css).toMatch(/button:not\(\[class\*="Mui"\]\)[\s\S]*?border:\s*none/);
    expect(css).toMatch(/button:not\(\[class\*="Mui"\]\)[\s\S]*?background:\s*transparent/);
    expect(css).toMatch(/-webkit-appearance:\s*none/);
  });

  it("positions screenplay structure layers and hit targets with bundled CSS", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../editor/structureLines.css"), "utf-8");
    expect(css).toMatch(/\.cm-android-structure-enabled\s*\{[^}]*isolation:\s*isolate/);
    expect(css).toMatch(/\.cm-structure-picker\s*\{[^}]*position:\s*absolute/);
    expect(css).toMatch(/\.cm-android-structure-enabled \.cm-scroller\s*\{[^}]*position:\s*relative/);
    expect(css).toMatch(/\.cm-android-structure-layer\s*\{[^}]*position:\s*absolute[^}]*top:\s*0[^}]*left:\s*0/);
    expect(css).toMatch(/\.cm-android-structure-layer > \.cm-android-structure-line,\s*\.cm-android-structure-layer > \.cm-android-structure-hit\s*\{[^}]*position:\s*absolute/);
  });

  it("renders scene numbers only on the right side without altering editor margins", () => {
    const globals = fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf-8");
    expect(globals).toMatch(/\.cm-fountain-heading\s*\{[^}]*position:\s*relative/);
    expect(globals).toMatch(/\.cm-fountain-heading\[data-scene-number\]::after\s*\{[^}]*content:\s*attr\(data-scene-number\)/);
    expect(globals).not.toMatch(/\.cm-fountain-heading\[data-scene-number\]\s*\{[^}]*margin-right:/);
    expect(globals).not.toMatch(/\.cm-fountain-heading\[data-scene-number\]::before/);
  });

  it("bundles switch geometry and visible PDF button states", () => {
    const globals = fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf-8");
    expect(globals).toMatch(/\.toggle-switch\s*\{[^}]*position:\s*relative/);
    expect(globals).toMatch(/\.toggle-switch > input\s*\{[^}]*position:\s*absolute[^}]*opacity:\s*0/);
    expect(globals).toMatch(/\.toggle-switch > input:checked \+ \.toggle-switch-track::after\s*\{[^}]*transform:\s*translateX/);
    const pdf = fs.readFileSync(path.resolve(__dirname, "../components/pdf/pdfExport.css"), "utf-8");
    expect(pdf).toMatch(/\.pdf-style-toggles\s*\{[^}]*display:\s*inline-flex/);
    expect(pdf).toMatch(/\.pdf-style-toggle\[aria-pressed="true"\]\s*\{[^}]*background:\s*var\(--accent-color\)/);
  });

  it("bundles both parts of the Android watermark opacity slider", () => {
    const css = fs.readFileSync(path.resolve(__dirname, "../components/pdf/pdfExport.css"), "utf-8");
    expect(css).toMatch(/\.pdf-opacity-slider\s*\{[^}]*appearance:\s*none/);
    expect(css).toMatch(/\.pdf-opacity-slider::-webkit-slider-runnable-track\s*\{[^}]*background:/);
    expect(css).toMatch(/\.pdf-opacity-slider::-webkit-slider-thumb\s*\{[^}]*appearance:\s*none[^}]*background:/);
  });

  it("loads Canvas layout and the vendor toolbar styles as bundled CSS", () => {
    const entry = fs.readFileSync(path.resolve(__dirname, "../main.tsx"), "utf-8");
    expect(entry).toContain('import "@excalidraw/excalidraw/index.css"');
    expect(entry).toContain('import "./editor/canvas/canvas.css"');
    const css = fs.readFileSync(path.resolve(__dirname, "../editor/canvas/canvas.css"), "utf-8");
    expect(css).toMatch(/\.mobile-canvas > \.excalidraw\s*\{[^}]*position:\s*absolute[^}]*height:\s*100%/);
    expect(css).toMatch(/\.excalidraw--mobile \.App-mobile-menu\s*\{[^}]*max-height:[^}]*overflow:\s*auto/);
    expect(css).toContain(".canvas-export-option");
    expect(css).toMatch(/@media \(pointer: coarse\)\s*\{\s*\.mobile-canvas \.HintViewer\s*\{[^}]*display:\s*none/);
  });

  it("ensures vite.config.ts does not isolate MUI or Emotion into asynchronous chunks", () => {
    const viteConfigPath = path.resolve(__dirname, "../../vite.config.ts");
    const viteConfig = fs.readFileSync(viteConfigPath, "utf-8");

    // Must never split @mui or @emotion into a separate async chunk that lags behind DOM rendering
    expect(viteConfig).not.toContain('"node_modules/@mui/"');
    expect(viteConfig).not.toContain('"node_modules/@emotion/"');
  });
});
