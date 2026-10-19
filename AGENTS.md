# ActOne-Screenplay-Android Agent Instructions

## Overview

Android screenplay editor using React, TypeScript, MUI, CodeMirror 6, Tauri v2, Vite, and Vitest. Desktop counterpart: `../ActOne-Screenplay`.

## Core Rules & Conventions

- **Source of Truth**: Current source code is authoritative over docs/TODOs. Read `docs/` only when necessary (e.g. before major architecture/public behavior changes).
- **UI Guidelines & Release Parity**: Always code and style for the production release build, never relying on debug-only dev-server behaviors. Never depend on dynamic runtime CSS injection (like Emotion/MUI runtime styles) for core UI layout or element resets. Android WebKit/WebView applies default user-agent styles (e.g. `button` borders, background colors, padding) in release bundles if not explicitly normalized in static CSS. All buttons, inputs, SVGs, radios, and interactive surfaces must have static CSS resets in static stylesheets (`src/index.css`). Never split `@mui` or `@emotion` into separate asynchronous chunks in `vite.config.ts`. An automated contract test (`src/platform/releaseStyles.test.ts`) guards these rules and runs on `npm test`. Do not use left-side vertical colored accent lines/bars on scene items or lists. Design for touch, responsive layouts, safe areas, and software keyboards.
- **React/TS**: Use named exports, `interface` for objects, and `type` for unions. Store cross-event state in React state + `useRef`. Icons belong in `src/components/Icons.tsx`. Fonts are bundled in `fonts.css`.
- **Editor**: Preserve selection, focus, and undo history. Respect composition/IME input. Keep visual formatting separate from source text.
- **Tauri & Cross-Platform**: Guard Tauri API calls with `typeof window !== "undefined" && "__TAURI_INTERNALS__" in window`. Use `Path`/`PathBuf` in Rust and platform-provided storage paths. Normalize `\r\n` to `\n` on text read. Use `e.key` and `e.ctrlKey || e.metaKey` for keyboard shortcuts.
- **Desktop Compatibility**: Keep shared Fountain behavior and `.actone` files compatible with ActOne-Screenplay. Refer to desktop implementations when needed.
- **Code Structure & Modularity**: No monolithic files. Create a new file for each module, component, hook, or distinct unit of functionality created here afterwards. Keep files focused, clean, readable, and human-crafted (no dense single-line code cramming or unformatted one-liner blocks).
- **Documentation**: After feature additions, removals, or changes, update relevant `docs/` and help articles if needed and present.
- **Verification**: Limit agent verification to relevant automated tests, error checks, and builds. Always ensure production bundle compiles clean (`npm run build`, `npm run lint`, `npm run typecheck`). The user handles manual feature testing. Do not launch browsers, emulators, or devices, or perform visual checks unless the user explicitly asks. Avoid repeated checks that waste time or tokens.

## Design System

`../ActOne-Screenplay/docs/DESIGN.md` is the shared design reference. Follow ActOne's theme tokens, typography, and component conventions while adapting layouts for mobile. Keep local design documentation and runtime styles in sync as they are established.

## Commands

Use the scripts available in the local project:

```bash
# Frontend: npm test | npm run typecheck | npm run lint | npm run build
# Rust (when present): cargo test --manifest-path src-tauri/Cargo.toml --locked
```
