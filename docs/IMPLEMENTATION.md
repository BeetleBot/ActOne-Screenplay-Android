# Implementation & Architecture

Screenplay format import and export are described in [SCREENPLAY_TRANSFER.md](SCREENPLAY_TRANSFER.md).

## Core Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Material UI (MUI v9) with Emotion styling.
- **Editor**: CodeMirror 6 with customized Fountain syntax extensions, line type classifiers, and touch formatting commands.
- **Production Syntax**: The desktop Fountain parser and CodeMirror tag decorations handle `[[marker red: Beat]]`, scene heading `[[color blue]]` (or a six-digit hex color), and `[[storyline A, B]]`. The mobile stylesheet defines the desktop Classic Light scene-color palette used by those decorations.
- **Mobile Runtime**: Tauri v2 with Rust native bridge and Android Gradle integration.
- **Testing**: Vitest with `@testing-library/react` and jsdom.

## Architecture & Modularity

Per local architectural guidelines, monolithic files are strictly avoided. Functionality is organized into focused, single-responsibility modules:

- `src/components/WelcomeScreen.tsx`: Material UI floating island cards, New/Open project actions, recent screenplay list with relative timestamps.
- `src/components/EditorHeader.tsx`: Minimal translucent top capsule displaying document title and save status, smoothly animated on type/scroll.
- `src/components/FloatingCommandButton.tsx`: Floating action button that adapts to software keyboard position via `visualViewport` event tracking.
- `src/components/CommandPalette.tsx`: MUI Dialog-based command search with keyboard navigation and shortcut execution.
- `src/components/NewProjectDialog.tsx`: Dialog for creating a new `.actone` screenplay and invoking the native save file picker.
- `src/components/RenameProjectDialog.tsx`: Dialog for renaming the active project.
- `src/components/ScriptSelectorSheet.tsx`: Bottom sheet for switching between screenplay files in a multi-script project bundle.
- `src/components/ToastNotification.tsx`: Toast notifications with optional download actions.
- `src/platform/preventZoom.ts`: Multi-touch, gesture, and mousewheel zoom interceptor.
- `src/platform/files.ts`: Storage permissions, native file picking, and path resolution for `.actone` and `.fountain` files.
- `src/document/project.ts`: Pure serialization/deserialization for desktop-compatible `.actone` zip archives.
- `src/document/storage.ts`: IndexedDB draft persistence and sequential write queue.

## Persistence & File Access

PDF export uses the desktop Rust renderer through a mobile export page. See [PDF_EXPORT.md](PDF_EXPORT.md) for supported options and the browser development bridge.

1. **Dual Persistence Model**:
   - Every change is immediately queued and written to local device IndexedDB storage to prevent data loss.
   - If an external file path is available, changes are written to the disk path via Tauri filesystem plugins and Android ContentProvider resolution (`resolveRealPath` in `MainActivity.kt`).
2. **Read-Only / Scoped Storage Protection**:
   - When a file is opened from a read-only directory (such as Downloads on modern Android), background autosave catches IPC permission errors gracefully, retains local device persistence, and offers a "Save .actone copy" export path.

## Native Layer (Android)

- **Status Bar Appearance**: `MainActivity.kt` configures `enableEdgeToEdge(statusBarStyle = SystemBarStyle.light(...))` and `isAppearanceLightStatusBars = true` so the status bar icons render dark over the light canvas.
- **Anti-Zoom Controls**: `MainActivity.kt` and `RustWebView.kt` disable `supportZoom` and `builtInZoomControls` on the underlying `WebView`.
- **All-Files Access**: Bridges `MANAGE_EXTERNAL_STORAGE` checks and system settings intents for direct document access.
