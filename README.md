# ActOne Mobile

Open **Project Settings** from the command palette to edit a saved .actone project’s genre, logline, and cover image. The cover travels with the project and appears in Recent Scripts and Continue Writing.

## Writing and exporting

- Create a **Canvas** from an empty project or choose **Canvas** when adding a document to an existing project. Draw, double-tap a shape to add text, or place pictures on the board. Use the hand tool to drag the canvas. Canvas documents save with the project and open in ActOne Desktop. Choose **Save Canvas image** to save a PNG or SVG. After inserting a picture, you can keep it or optimize it for the project. On phones, the shape panel scrolls so you can still see the canvas while changing colors or styles.

- Turn on **Show structure lines** under **Settings → Display**. On a phone, tap the left gutter to jump to the innermost heading. To choose an act, sequence, or scene, hold in the gutter, slide onto its enlarged lane without lifting, then release. Release outside the picker to cancel. On wider editors such as tablets, tap a structure line directly. Sections use the extra room to sit out from the screenplay text.

- Tap **Preview PDF** on the export page to check the pages with your current settings. Scroll through the pages or drag the scroll rail to move quickly. Pinch to zoom and drag to pan. Use Android Back to return to your settings. Choose **Export PDF** when you are ready to save the file.

- Screenplay PDFs keep scene headings with the next block. Long action and dialogue split across pages. Continued dialogue uses (MORE) and repeats the cue with (CONT'D). Short dual dialogue stays side by side when it fits on one page.
- Prose PDFs preserve formatting and content in compact Markdown lists, including nested items, task lists, and links.
- If a storage provider denies a save, keep the project open to retry or choose **Save .actone copy** to write to a different location.

## Regression checks

Run `npm test` for editor and document-provider checks, including edits made while an autosave is in flight. The provider tests simulate writes and permission failures. The Rust suite exercises ordinary file replacement and uses a checked-in desktop sample to verify bundle compatibility.

Run `npm run test:pdf-layout` to build the Rust fixture generator and inspect the resulting PDFs with PDF.js. The fixtures check Letter and A4 layout, continuation markers, scene heading placement, content through page breaks, and dual-dialogue columns. The editor and PDF export both use the Rust renderer for screenplay pagination.
