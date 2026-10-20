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
- `src/components/ActivityButtons.tsx`: The leftmost editor dock control opens staggered circular Activity Buttons using the desktop icons. Scene Navigator opens a full-screen page; Marker list, Notepad, and Parking remain placeholders. Includes outside/Escape dismissal, keyboard navigation, reduced motion, and touch focus preservation.
- `src/components/navigator/SceneNavigatorPage.tsx`: Full-screen phone/tablet Navigator, with the editor mounted underneath. Includes desktop outline hierarchy, number/color badges, synopses, storyline tags, search, combined color/storyline filters and counts, visibility toggles, persisted outline size, section collapse, original Fountain scene copying, keyboard navigation, Undo/Redo, and per-document view/scroll state. The model also supports Markdown heading navigation; the app's existing prose-editing restrictions remain in place.
- `src/components/navigator/useHoldToDrag.ts`: Stationary hold activates row dragging without a grip. Early movement remains native touch scrolling. Provides insertion/inside/root targets, delayed section expansion, edge autoscrolling, Escape/Back cancellation, and click suppression after release. The row actions provide an alternative Move destination panel.
- `src/editor/moveOutlineBlock.ts`: Desktop semantic scene/section move transactions. Retains scene text and metadata, moves section subtrees, adjusts hash depths, maps all editor selection ranges to their original content, and isolates each move in history. Navigation edits do not trigger typewriter recentering. Saves continue through the existing project update/autosave path.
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
