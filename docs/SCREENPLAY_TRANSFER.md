# Screenplay import and export

The welcome screen's **Import Screenplay** button accepts `.pdf`, `.fountain`, `.fdx`, and `.fadein`. It converts the chosen file to Fountain, asks where to save a new `.actone` project, then opens that project. Canceling either picker leaves the current project in place.

Fountain import reads UTF-8 and normalizes line endings. FDX and Fade In import use copies of the desktop TypeScript conversion functions. PDF import calls the desktop `pdf2fountain` library in a background Rust task on Android. PDF import is unavailable in the standalone browser preview.

The command palette's **Export Screenplay** action opens a separate mobile page with Fountain, Final Draft (FDX), and Fade In choices. Fountain has title page, section, and synopsis options; FDX and Fade In have the title page option. All formats use the desktop Fountain cleanup function, and FDX/Fade In use copies of the desktop Rust converters with the existing shared screenplay parser. Export writes the selected format through the platform save picker. FDX and Fade In export require the Android app; Fountain export also works in a browser.

**Export PDF** remains a separate command and page.
