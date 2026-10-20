# ActOne-Screenplay-Android
Android screenplay editor (React, TS, MUI, CM6, Tauri v2, Vite). Desktop/Design: `../ActOne-Screenplay` (`docs/DESIGN.md`).

- **Truth**: Code overrules docs. Read `docs/` only for major architectural changes. Keep docs updated.
- **UI/Styles**: Production target only. Static CSS resets in `src/index.css` for buttons/inputs/SVGs/radios (no dynamic CSS injection for layout/resets; Android WebView defaults break release builds). Never async-chunk `@mui`/`@emotion` in `vite.config.ts` (`src/platform/releaseStyles.test.ts`). No left-side colored accent bars on scene items. Touch/safe-area/soft-keyboard first.
- **React/TS**: Named exports; `interface` objects, `type` unions; cross-event state in React state + `useRef`. Icons in `src/components/Icons.tsx`; fonts in `fonts.css`. One modular file per component/hook.
- **Editor**: Preserve selection/focus/undo; respect IME; decouple visual formatting from text.
- **Platform**: Guard Tauri with `typeof window !== "undefined" && "__TAURI_INTERNALS__" in window`. `\r\n` -> `\n`. Shortcuts: `e.key` + `e.ctrlKey || e.metaKey`. Rust: `PathBuf` + platform storage paths. Desktop Fountain/`.actone` compatibility.
- **Verification**: Auto-checks only (`npm test`, `npm run typecheck`, `npm run lint`, `npm run build`; `cargo test --manifest-path src-tauri/Cargo.toml --locked`). Never launch browsers/emulators or do manual visual checks.
