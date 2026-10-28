# Implementation & Architecture

Screenplay format import and export are described in [SCREENPLAY_TRANSFER.md](SCREENPLAY_TRANSFER.md).

## Core Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Material UI (MUI v9) with Emotion styling.
- **Editor**: CodeMirror 6 with customized Fountain syntax extensions, line type classifiers, and touch formatting commands.
- **Production Syntax**: The desktop Fountain parser and CodeMirror tag decorations handle `[[marker red: Beat]]`, scene heading `[[color blue]]` (or a six-digit hex color), and `[[storyline A, B]]`. The mobile stylesheet defines the desktop Classic Light scene-color palette used by those decorations.
- **Mobile Runtime**: Tauri v2 with Rust native bridge and Android Gradle integration.
- **Testing**: Vitest with `@testing-library/react` and jsdom.

## Architecture & Modularity

### Mobile appearance

- `theme/palettes.ts` defines Classic, Pitch, and fallback Material light/dark palettes and validates the separate device appearance preference. `AppearanceProvider.tsx` resolves Auto against the system media query, updates CSS tokens and the MUI theme together, and restores choices before React renders. No desktop theme engine is imported.
- Settings has independent Auto/Light/Dark and Classic/Pitch/Material rows. All pages, editor backgrounds/text, menus, docks, dialogs, and welcome/permission views use shared tokens. Surface fills replace decorative box borders. Primary and secondary text are tested at 4.5:1 or better across palette surfaces and selected states.
- `appearance.rs` bridges system-bar appearance and Android Material tonal colors through `MainActivity`. Material uses Android 12+ system accent/neutral resources, caches the light/dark palettes for startup, and refreshes on focus/resume; older Android/browser previews use the local palette. Native status/navigation icons and inset backgrounds follow the resolved app theme.
- Startup uses the Android system splash followed directly by Welcome. The redundant HTML/React animated logo screen is removed.

Per local architectural guidelines, monolithic files and micro-fragmentation are avoided. Functionality is organized into focused, feature-scoped modules (~150–400 lines sweet spot):

- `src/components/WelcomeScreen.tsx`: Material UI floating island cards, New/Open project actions, recent screenplay list with relative timestamps.
- `src/components/EditorButtons.tsx`: Floating circular top actions (Back to Welcome Screen, Quick Settings) with safe-area padding and auto-fade on editing.
- `src/components/ActionDock.tsx`: Unified dock across the app. Adapts per view mode:
  - **Editor**: Activity Buttons on left, document title / breadcrumb pill with dynamic saving pulse (`Saving...` -> `Saved Successfully` check badge) in center, and Command Palette trigger on right.
  - **Navigator (`NavigatorActionDock`)**: Left filter button with active count badge, centered search outline bar, right display options button.
  - **Export Pages (`ButtonActionDock`)**: Single full-width primary pill action with fluid transition from export action to spinner (`Exporting…`) to success confirmation (`Export Successful`).
- `src/components/actionDock.css`: The shared Action Dock design language and `--dock-*` tokens. `DockSurface`, `DockField`, and `DockButton` in `ActionDock.tsx` supply every editor/page dock with the same 52px shell, inset neutral capsules, round controls, 16px input text, focus/hover feedback, reduced-motion behavior, and 240ms extension motion. No feature owns a competing dock skin. See [ACTION_DOCK.md](ACTION_DOCK.md) for anatomy, variants, and component usage. Marker/Parking search and Task composition use these same primitives.
- `src/components/CommandPalette.tsx`: Searchable command list and dropup palette with keyboard navigation and shortcut execution.
- `src/components/search/FindReplaceDock.tsx`: The screenplay Edit command supplies FindReplaceControls through the existing ActionDock content slot, transforming that same mounted 52px dock in place. Replace extends that same surface from 52px to 100px through a CSS height transition; its persistent inert-when-collapsed tier fades/slides in while Find stays anchored at the bottom. Reduced-motion preferences disable animation. Bulk confirmation swaps the replacement row without adding height. It owns cancellable, bounded literal match scans, match navigation, case/whole-word options, expandable replacement, inline bulk confirmation, and isolated undo transactions. Live document identity checks reject stale replacement ranges; input composition blocks search actions. The editor stays mounted and editable. `searchHighlights.ts` ports desktop's viewport match decorations, including active selection highlighting, and `findReplace.css` handles the safe-area-aware, keyboard-resized dock. Full result browsing and selective replacement are deferred.
- `src/components/navigator/SceneNavigatorPage.tsx`: Full-screen phone/tablet Navigator, with the editor mounted underneath. Includes desktop outline hierarchy, number/color badges, synopses, storyline tags, bottom Action Dock search, combined color/storyline filters and counts, visibility toggles, section collapse, original Fountain scene copying, keyboard navigation, top Undo/Redo actions, list scrolling fluidly behind the Action Dock, and per-document view/scroll state.
- `src/components/navigator/useHoldToDrag.ts`: Stationary hold activates row dragging without a grip. Early movement remains native touch scrolling. Provides insertion/inside/root targets, delayed section expansion, edge autoscrolling, Escape/Back cancellation, and click suppression after release.
- `src/components/xray/XrayPage.tsx`: Command-palette-launched screenplay analysis designed for phones. Overview uses compact stats, a responsive rhythm strip, writing-balance bar and review prompts. Cast uses ranked character rows and shared-scene pairings; World uses separated count rows; Method explains and adjusts reading estimates. The shared Action Dock switches these sections and searches Cast/World in place. There is no scene list or export action. Character profiles are editable and stored per screenplay. See [17-xray.md](features/17-xray.md).
- `src/editor/sceneBlock.ts`: Semantic scene block utilities and outline line helpers.
- `src/components/ProjectDialogs.tsx`: Consolidated project dialogs (New Project, Rename Project, New Document) using unified bottom Sheet components with full Android back gesture handling.
- `src/components/DocumentDropdownMenu.tsx`: Project document dropup card displaying all bundled scripts, with new document creation and back gesture dismissal.
- `src/components/pdf/PdfExportPage.tsx`: Dedicated full-screen PDF export screen with dynamic island Action Dock export action.
- `src/components/ScreenplayExportPage.tsx`: Full-screen format export screen (Fountain, Final Draft FDX, Fade In) with dynamic island Action Dock export action.
- `src/components/ToastNotification.tsx`: Toast notifications with optional download actions.
- `src/platform/preventZoom.ts`: Multi-touch, gesture, and mousewheel zoom interceptor.
- `src/platform/files.ts`: Storage permissions, native file picking, and path resolution for `.actone` and `.fountain` files.
- `src/document/project.ts`: Pure serialization/deserialization for desktop-compatible `.actone` zip archives and unified project saving logic.
- `src/screenplay/screenplayTransfer.ts`: Consolidated screenplay import, export, and format byte serialization.
- `src/document/storage.ts`: IndexedDB draft persistence and sequential write queue.

## Persistence & File Access

### Title Page editor

- `components/titlePage/TitlePageEditorPage.tsx` provides the full-screen mobile form through Format → Edit Title Page in the command palette. The editor stays mounted underneath. The form initializes from the current editor document and supports desktop fields, multiline contact/notes, common Authors/Credits/Date aliases, Clear, Back cancellation, and Apply.
- `titlePageModel.ts` ports desktop title-page extraction/serialization and preserves custom metadata. Apply replaces only the title-page prefix using an isolated CodeMirror transaction, preserving source body and mapped selection, and joins the existing project/save pipeline. Tests cover prefill, edit/create/clear, cancellation, one-step undo/redo, custom metadata, and `.actone` save/reopen.

### Editor settings

- `components/settings/SettingsPage.tsx` groups font previews, Auto Save and interval, editing assists, and display preferences into touch rows. `editorPreferences.ts` validates and persists device preferences using desktop storage keys. Autocomplete defaults off and retains explicit opt-in; other defaults match desktop. Its compact inline chip accepts touch input without a return-key symbol. These preferences stay outside screenplay bundles.
- `components/SelectField.tsx` replaces native selects and the former expanding PDF select with a shared anchored menu. It portals into its containing page, uses fixed positioning to avoid layout shifts, flips above when space is limited, and bounds long option lists. Scroll/resize tracking, outside dismissal, and a capture-phase Android Back handler keep the menu attached to the page without closing the page itself.
- `ScreenplayEditor.tsx` reconfigures writing assists through a CodeMirror compartment without remounting the editor or resetting history/selection. Font and Line Focus use static CSS; Hide Markup uses the existing syntax effect. `autoContd.ts` is ported from desktop and displays virtual continuation cues without editing source. `inlineAutocomplete.ts` retains desktop character/location/extension matching with touch acceptance. `writingAssistance.ts` handles Smart Quotes, Android parenthesis matching, and active-line decoration while respecting IME.
- Auto Save uses the selected interval and waits for two seconds of typing idle; disabling it stops periodic saves. Explicit saves, page-close/lifecycle flushes, and existing failure handling remain available. Activity data uses the same periodic policy.

### Rail

- `src/editor/rail.ts` installs the editor's Rail as a CodeMirror view plugin. It builds scene stops from the Fountain parser after edits settle, then reuses that map while scrolling. A page of manual scrolling reveals the tick rail; idle hides it. All ticks have equal contrast, with a wider current-scene marker and a heading preview during drag.
- Pointer capture and one retargetable animation loop keep scene scrubbing responsive. Geometry reads use CodeMirror's measurement cycle and estimated line blocks for offscreen scenes. Navigation suspends typewriter centering without changing editor text, selection, focus, or history. Cancellation, resumed typing, reduced motion, and editor teardown stop motion cleanly.
- `src/editor/rail.css` defines the right-edge touch target and solid ticks. `rail.test.ts` covers scene offsets, reveal/idle behavior, touch scrubbing, release/cancellation, IME protection, editing, and real editor mounting/cleanup. Page-based stops are a future addition; the feature is named Rail.

### Marker list, Notepad, Parking and Tasks

- `src/components/activities/ActivityPages.tsx` provides touch-oriented full-screen pages. Marker list includes search, color counts/filtering, line numbers, scene context, storyline tags, and jump-to-line navigation, styled as a continuous list like Scene Navigator. Notepad edits a screenplay's notes. Parking offers search, insert/delete, and on-screen Undo/Redo, without an add button.
- `activityModel.ts` reads and updates filename-keyed `notepad`, `parking`, and `todos` settings, retaining other screenplays and legacy shared data. The existing bundle writer saves these as `notepad.json`, `parking.json`, and `todos.json`; marker annotations remain in Fountain source. Tests reopen saved bundles through both mobile and desktop readers.
- Tasks in `ActivityPages.tsx` matches desktop add/toggle/delete behavior, Pending/Completed row badges, completion timestamps, and the collapsible Completed group, using mobile touch controls and the shared activity save path.
- Parking text and metadata share CodeMirror history transactions through a state field and inverted effects. Each add, insert, or delete is undoable as one operation. The editor's parking-change callback updates the current project alongside source changes. Activity data follows the selected Auto Save policy and is flushed on closing the page, using the existing save/error handling.
- `SelectionActions.tsx` exposes a guarded selected-text bridge. Android `MainActivity.onActionModeStarted` adds Add to parking to the native selection toolbar only for a selected, active screenplay. It preserves the native actions and waits for text capture before dismissing the selection toolbar. Browser development uses a context-menu fallback. Background/inert editors and IME composition cannot park text.

PDF export uses the desktop Rust renderer through a mobile export page. See [PDF_EXPORT.md](PDF_EXPORT.md) for supported options and the browser development bridge.

1. **Dual Persistence Model**:
   - Every change is immediately queued and written to local device IndexedDB storage to prevent data loss.
   - If an external file path is available, changes are written to the disk path via Tauri filesystem plugins and Android ContentProvider resolution (`resolveRealPath` in `MainActivity.kt`).
2. **Read-Only / Scoped Storage Protection**:
   - When a file is opened from a read-only directory (such as Downloads on modern Android), background autosave catches IPC permission errors gracefully, retains local device persistence, and offers a "Save .actone copy" export path.

## Native Layer (Android)

- **Opening `.actone` files**: Android VIEW/EDIT intent filters handle file-manager launches, including generic ZIP/binary MIME types used by document providers. `MainActivity` validates the display-name extension and queues requests across WebView startup. `take_open_document` bridges the queue to React; the current screenplay is flushed before switching. Persistent read/write grants keep the original URI; temporary or read-only grants create a durable editable copy in app storage and show a notice. The normal bundle reader, recents, editor and saving pipeline handle both cases.
- **Release assets**: Cargo defaults to `custom-protocol`; the signed build explicitly selects it. `build.rs` rejects release compilation without bundled assets, preventing a release from silently depending on Vite. Development through the Tauri CLI still disables the default for live reload.

- **Status Bar Appearance**: `MainActivity.kt` configures `enableEdgeToEdge(statusBarStyle = SystemBarStyle.light(...))` and `isAppearanceLightStatusBars = true` so the status bar icons render dark over the light canvas.
- **Anti-Zoom Controls**: `MainActivity.kt` and `RustWebView.kt` disable `supportZoom` and `builtInZoomControls` on the underlying `WebView`.
- **All-Files Access**: Bridges `MANAGE_EXTERNAL_STORAGE` checks and system settings intents for direct document access.

### Project landing pad

New projects are saved with no documents and open the Project Workspace landing pad. Create a new script adds and saves the first Fountain document before entering the editor. Import document uses the existing Fountain/FDX/Fade In/PDF importer and saves the result inside the current empty project. Create a new prose adds a Markdown document and opens the prose editor. Empty .actone projects remain empty when reopened, including from Recents; editor controls appear once a document exists.

The landing pad uses the in-project Action Dock with the project filename, document menu, and project-level commands. A centered “Create a file to start writing” prompt and individual borderless surface actions distinguish it from Welcome. Document-specific commands and activities become available in the editor. Content reserves space for the top actions and bottom dock, including safe areas.

### Mobile document management

The Project dropup provides a three-dot button per file with a compact Rename, Duplicate, Delete dropdown. Reordering uses touch drag handles (with Up/Down arrow keys for keyboard access), not menu commands. Prose documents can be opened, edited and managed. Rename and Duplicate use explicit name forms; duplicates start with a unique Copy name and keep the current editor active. Delete requires confirmation. Changes save before committing to the UI, preserve the active document through reordering, migrate filename-keyed metadata, and remove obsolete archive entries. Deleting the last document shows the landing pad. Prose-only projects open in the prose editor.


### Prose editing on Android

Project documents now support both Fountain and Markdown editors. Prose creation is enabled in the landing pad and New Document dialog; the Project dropup opens either type. The shared mobile CodeMirror shell selects dedicated prose extensions, so screenplay autocomplete, automatic CONT’D, Fountain input handlers and scene rail do not run for Markdown. Prose retains undo, selection parking, keyboard/safe-area behavior, autosave and document management. The default live preview can switch to Markdown source through the dock command.

`src/editor/prose/` adapts desktop Markdown preview, parser-progress and table-formatting logic. Prose uses direct Markdown editing without a persistent formatting toolbar; hardware keyboard shortcuts support bold and italic, and table navigation supports Tab/Shift-Tab. Inactive tables render as horizontally scrollable previews; tapping a cell reveals the Markdown source for editing. Android beforeinput continues Markdown lists without disturbing IME composition. Navigator uses parsed Markdown headings, including Setext headings, excluding code fences. Its activity label and page title are Navigator in both modes. Notepad, Tasks and Parking remain available; scene markers, Title Page and screenplay exports are screenplay-only.

Import accepts `.md`/`.markdown` and adds documents to the open project (or creates a project from Welcome). Export Markdown writes the current source through the existing Android document picker. Prose PDF export uses the desktop `pdf/prose` AST and krilla exporter, including tables, lists, headings, links, code, multilingual text and shared watermarks. A `prose` settings flag selects this branch in the existing Rust render command and dev preview bridge; screenplay exports retain their original branch. Prose PDF options expose document and watermark settings without screenplay formatting controls. No emulator/browser verification is used.


### Precise screenplay page numbers

`src-tauri/src/pagination.rs` exposes `get_page_breaks`, using the same `PdfExporter::get_page_breaks` layout pass as desktop. It uses the selected paper size, editor font, automatic CONT’D preference, and project element/script-font settings. Like desktop's editor counter, it calculates body pages with title-page awareness, with sections/synopses and scene-forced page breaks disabled. It uses the PDF engine's shaping, wrapping and orphan/dialogue rules; editor viewport dimensions never enter the calculation. This precise mode is screenplay-only, matching desktop; prose has no approximate counter.

Settings → Display → **Page number calculation** persists US Letter (default) or A4 separately from export settings. `DocumentPagination.tsx` debounces edits by 200 ms, serializes native calls, coalesces queued revisions and discards stale results across text, document, font and settings changes. Cursor movement uses the returned one-based source-line breaks without recalculating layout. Title pages are not included in numbered screenplay pages. While a revision is pending the pill shows `Page …`; failures show `Page —`, never a guessed number.

The centered top pill shows `Page current / total`, remains present when writing hides the other editor controls, and dims its text over an opaque surface. It reserves neither page-sized editor layout nor export paper settings. A development-only `/__actone/pdf/pagination` endpoint uses the same Rust binary via `--pagination`; rebuild it with `npm run pdf:engine` after native changes. No browser/emulator visual checks are run.


### Rail behaviour

Settings → Display → **Rail Behaviour** offers **Scene Based** (default) and **Page Based**, persisted independently of page-size and export settings. The editor switches rail modes live without replacing the editor, moving the selection, or altering undo history. Scene Based retains the existing scene-heading stops. Page Based receives the same current Rust layout used by the page pill and creates a scroll stop per numbered body page, respecting the selected A4/US Letter calculation and excluding title pages from numbering. Its preview and accessibility text identify the selected page and total. Editing or changing layout settings invalidates page stops until fresh pagination arrives; there is no scene or estimated-page fallback. Both modes preserve touch scrolling, IME guards, smooth/reduced-motion scrubbing, and automatic hiding. Prose retains its existing editor behaviour.

The rail uses a thin neutral track, sparse dot landmarks, and a rounded current-position thumb. The touch target stays 44 px wide; dragging shows a compact floating label without a full-height filled capsule. Every scene/page remains reachable even when its marker is visually suppressed.
