# PDF export

The command palette's **Export PDF** command opens a full-screen Android page with Document, Formatting, and Watermarks tabs. The footer keeps Export within reach while the options scroll. Preferences are saved in the project, alongside desktop-compatible elementFormats, sceneNumberMode, exportSceneColors, and watermarkSettings keys.

## Desktop feature parity

- A4 or US Letter, selected directly in the export page.
- Include title page, scene colors, section headings, and synopses.
- Start each scene on a new page.
- Courier Prime or Courier Prime Sans.
- Automatic detection of the desktop's nine Indic scripts, bundled font choices, and searchable installed fonts.
- Scene numbers off, left only, or mirrored on both sides.
- Bold, italic, and underline for scene headings, action, character, parenthetical, dialogue, lyrics, transition, shot, and centered text.
- Automatic character CONT'D handling.
- Header and footer watermark text with independent opacity.
- Diagonal center text or image watermark, opacity, image selection, and grayscale conversion.
- Editable PDF filename, native save destination, reset, and visible export errors.

## Renderer

The screenplay parser, rich strings, fonts, pagination, title page, dialogue continuation, dual dialogue, scene colors, and PDF writing come from the desktop Rust engine in `../ActOne-Screenplay/src-tauri/src/pdf`. The Android copy lives in `src-tauri/src/pdf`. It adds Android system-font discovery; the core layout and rendering code stays the desktop implementation. Identical source, export options, and font files use identical layout rules. Installed font availability can differ between devices.

`src-tauri/src/pdf_commands.rs` maps the export settings, renders off the UI thread, and returns PDF bytes. Watermark images are embedded in project preferences, decoded to a temporary native PNG, and cleaned up after rendering. A desktop watermark path must be selected again on Android.

The previous pdfmake renderer has been replaced. In browser development, `npm run pdf:engine` builds a local stdin/stdout bridge; the Vite development server calls that same Rust renderer. This endpoint exists only in development. A standalone production web build requires the Android app for PDF export.

## Validation performed

- Type checking and lint passed during implementation.
- Six frontend preference and renderer-bridge tests passed.
- The copied desktop Rust tests passed: 92 passed; one existing fixture-dependent test ignored.
- The export page was opened at a 390 × 844 browser viewport.
- Further visual and device testing is left to the user at their request.
