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

  it("ensures vite.config.ts does not isolate MUI or Emotion into asynchronous chunks", () => {
    const viteConfigPath = path.resolve(__dirname, "../../vite.config.ts");
    const viteConfig = fs.readFileSync(viteConfigPath, "utf-8");

    // Must never split @mui or @emotion into a separate async chunk that lags behind DOM rendering
    expect(viteConfig).not.toContain('"node_modules/@mui/"');
    expect(viteConfig).not.toContain('"node_modules/@emotion/"');
  });
});
