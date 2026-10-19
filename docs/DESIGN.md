# Mobile Writer Design

Shared reference: `../../ActOne-Screenplay/docs/DESIGN.md`.
Runtime styles: `src/index.css`, `src/theme/theme.ts`, and `src/fonts.css`.

## Theme & Typography

- **Classic Light by Default**: Matches the desktop ActOne design system with a soft gray canvas (`#f4f4f5`), pure white elevated card surfaces (`#ffffff`), subtle borders (`rgba(0, 0, 0, 0.08)`), and high-contrast dark text (`#18181b`).
- **Screenplay Writing Font**: Defaults to `Courier Prime Sans` with bundled Indic script fallbacks (`Mukta Malar`, `Hind`, `Baloo`). Standard editor font size is 16px with a 1.45 line-height.
- **Interface Font**: `Inter` UI font with Material Design token adaptations via MUI (`@mui/material`).
- **Fountain Production Tags**: Marker and scene-color tags use the desktop Classic Light `--scene-color-*` palette. `[[marker red: Beat]]` and `[[color blue]]` show their named color in the editor; `[[storyline A, B]]` keeps the desktop note-tag decoration.
- **Status Bar & Navigation Bar**: Configured with `isAppearanceLightStatusBars = true` and `android:windowLightStatusBar = true` so the Android status bar icons (time, battery, Wi-Fi, cellular) render crisply in black/dark-gray over the light app canvas.

## Layout & Screenplay Margins

- **Screenplay Geometry**: Action and scene headings fill the page width. Character cues indent at 36%, dialogue insets at 13% margins, parentheticals at 22%/16%, and transitions align right.
- **Editor Margin**: Left padding is comfortably spaced from the bezel (`max(34px, calc(env(safe-area-inset-left) + 16px))`). Top padding clears the minimal floating header when scrolled to the top.
- **Responsive Tablet Breakpoint**: At 768px and above, the editor gains progressive desktop margins capped at 816px max-width.

## Interaction & Controls

- **Welcome**: Centered transparent ActOne mark and title with generous spacing, one compact primary action, understated Open/Import controls, and an unboxed recent-project list with fine separators. Uses the Classic Light palette without promotional copy.
- **Launch**: The HTML shell displays the transparent mark before React loads. Once React commits, a 650 ms transform/opacity reveal plays and the shell fades away. Reduced-motion preferences bypass the animation and delay.

- **Minimal Floating Header**: The screenplay name and save status float at the top in a translucent frosted-glass capsule (`backdrop-filter: blur(12px)`). It takes minimal vertical space and has zero layout shift.
  - **Auto-Hide on Typing**: Keystrokes smoothly slide the header up out of view (`transform: translateY(-100%); opacity: 0;`).
  - **Show on Intentional Finger Scroll**: Scrolling with a finger brings the header smoothly back into view. Programmatic scrolls (e.g. Typewriter mode centering or pressing Enter) do not reveal the header.
- **Bottom Controls and Keyboard**: The dock is anchored inside the editor frame. Android applies system-bar, cutout, and keyboard insets to the native content frame; native pages use its full height. Browser pages follow the visual viewport. Android does not reuse a cached visual-viewport height for dock positioning.
- **Typewriter Scrolling**: Writing centres the active line, including after IME composition finishes. Taps, selection changes, viewport changes, and finger/wheel scrolling do not force centring. A navigation gesture cancels queued centring; typing resumes it.
- **Files and Recents**: Android uses the system document picker with persistent read/write grants and retains the selected document URI. A failed save leaves the document dirty and attached to its original location. Leaving the editor is blocked if its edits cannot be saved; Save .actone copy provides a new location. Recents removes only confirmed missing files and retains bookmarks while access is unavailable. JNI document helpers are preserved during release optimization.
- **Touch & Zoom Lock**: Pinch-to-zoom is completely disabled across the viewport meta tag, CSS `touch-action: pan-x pan-y`, multi-touch event interceptors, and native Android WebView zoom controls.
