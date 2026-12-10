# ActOne Screenplay for Android

A mobile-first Fountain screenplay and story workspace for Android, built with **Tauri v2**, **Rust**, **React**, **TypeScript**, and **CodeMirror 6**. Designed for full `.actone` project compatibility with **ActOne Desktop**.

## Screenshots

| Welcome Screen | Script Editor | Structure Lines |
| :---: | :---: | :---: |
| ![Welcome Screen](docs/screenshots/welcome-screen.jpg) | ![Script Editor](docs/screenshots/script-editor.jpg) | ![Editor with Structure Lines](docs/screenshots/editor-with-structure-lines.jpg) |

| Scene Navigator | Prose Mode | Canvas Mode |
| :---: | :---: | :---: |
| ![Scene Navigator](docs/screenshots/scene-navigator.jpg) | ![Prose Mode](docs/screenshots/prose-mode.jpg) | ![Canvas Mode](docs/screenshots/canvas-mode.jpg) |

| Export Settings | PDF Preview | Export Output |
| :---: | :---: | :---: |
| ![Export 1](docs/screenshots/export-1.jpg) | ![Export 2](docs/screenshots/export-2.jpg) | ![Export 3](docs/screenshots/export-3.jpg) |

---

## Features

### Screenplay & Fountain Writing
- **CodeMirror 6 Fountain Editor**: Real-time visual screenplay formatting decoupled from plain-text Fountain source, with IME and soft-keyboard support.
- **Action Dock & Command Palette**: Quick-access formatting, element switching, fix-formatting tools, and fast navigation from the mobile toolbar and command palette.
- **Structure Lines**: Enable **Show structure lines** under **Settings → Display**. On phones, tap the left gutter to jump to the innermost heading, or press and slide across the enlarged lane picker to select an act, sequence, or scene (release outside to cancel). On tablets, tap structure lines directly.
- **Navigator, Search & X-Ray**: Outline/scene navigation, find & replace, and script insights.
- **Structure Templates**: Insert beat sheets and screenplay structure templates into your project.

### `.actone` Projects, Prose & Canvas
- **Desktop-Compatible `.actone` Bundles**: Open, edit, and save `.actone` project bundles shared with ActOne Desktop.
- **Project Settings**: Edit a saved `.actone` project's genre, logline, and cover image (displayed in Recent Scripts and Continue Writing) via the command palette.
- **Canvas Boards**: Create a **Canvas** from an empty project or add one to an existing project. Draw, double-tap shapes to add text, place and optimize images, pan with the hand tool, and export as **PNG** or **SVG**. Canvas documents save inside the `.actone` bundle and open in ActOne Desktop.
- **Prose & Title Page**: Edit Markdown prose notes and dedicated screenplay title pages alongside your scripts.
- **Resilient Saving**: If an Android storage provider denies a save, keep the project open to retry or use **Save .actone copy** to write to another location.

### Native Rust PDF Preview & Export
- **In-App PDF Preview**: Tap **Preview PDF** on the export page to inspect paginated output with your current settings—pinch to zoom, drag to pan, use the scroll rail to jump pages, and press Android Back to return.
- **Screenplay Pagination**: Keeps scene headings with the following block, splits long action and dialogue across page breaks, adds `(MORE)` and repeated `CHARACTER (CONT'D)` cues, and renders short dual dialogue side by side when it fits on one page.
- **Prose PDFs**: Preserves formatting in compact Markdown lists, including nested items, task lists, and links.
- **Import & Export**: Supports `.actone`, `.fountain`, `.fdx`, and `.pdf` workflows.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, MUI, CodeMirror 6, Excalidraw, PDF.js
- **Native / Backend**: Tauri v2 (Android), Rust (`krilla`, `cosmic-text`, `pdf2fountain`, `pulldown-cmark`)

---

## Development

### Prerequisites
- **Node.js** 22+ (tested on v24)
- **Rust** (stable) with the `aarch64-linux-android` target (`rustup target add aarch64-linux-android`)
- **Android Studio / SDK** (API 37 platform, Build Tools `36.0.0`, NDK `28.2.13676358`) and **Java 21**

### Common Commands

```bash
# Install dependencies
npm install

# Run frontend dev server
npm run dev

# Run on a connected Android device or emulator
npm run android:dev

# Type-check, lint, and build web assets
npm run typecheck
npm run lint
npm run build
```

---

## Testing & Verification

```bash
# Frontend unit & provider tests (Vitest)
npm test

# Rust unit & .actone bundle compatibility tests
cargo test --manifest-path src-tauri/Cargo.toml --locked

# PDF pagination & layout verification (Rust fixture + PDF.js checks)
npm run test:pdf-layout
```

- `npm test` covers editor behavior, UI components, and document-provider autosave/permission-failure simulations.
- `npm run test:pdf-layout` builds the Rust PDF fixture generator and verifies Letter/A4 pagination, continuation markers, scene heading placement, and dual-dialogue columns with PDF.js.

---

## Building & Signed Releases

### Local Builds
- **Debug / Test APK**: Run `Release\android\build-dev.bat` (outputs to `Release/artifacts/`).
- **Signed Release APK**: Run `Release\android\build-release.bat` (requires `Release/key/actone-release.jks` and `actone-release-credentials.txt`; outputs to `Release/signed artifacts/`).

### GitHub Actions Signed Releases
The workflow in [release-android.yml](.github/workflows/release-android.yml) builds, signs, and verifies the `arm64` release APK automatically on any `v*` tag push (or manual `workflow_dispatch` run) and attaches it to a GitHub Release.

Required repository secrets (**Settings → Secrets and variables → Actions**):
- `ANDROID_KEYSTORE_BASE64`: Base64-encoded `.jks` release keystore
- `ANDROID_KEYSTORE_PASSWORD`: Keystore / key password
- `ANDROID_KEY_ALIAS`: Signing key alias (defaults to `actone`)

---

## AI Development Clarification

- **Was this app "Vibe Coded"?** No.
- **Was this app completely developed by AI?** No, but AI assistance was used to create it.
- **So what is it?** ActOne is developed by a full-time writer with working knowledge of Rust and TypeScript. As a writer, he cannot dedicate all his time to the app itself, so AI handled some of the mundane and fine-tuning tasks. The architecture of the app's backend is completely designed by him, and the core engine is written completely by him, with inspiration drawn from other projects and open-source work.
- **What did AI handle?** The documentation, some UI elements, comments across all the files, the changelog files, and some complicated pieces of code that he couldn't handle himself.

---

## License

Licensed under **GPL-3.0-only**.
