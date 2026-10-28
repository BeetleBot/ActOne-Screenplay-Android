# ActOne Android Design Language

This is the design standard for ActOne Screenplay on Android. Use it for every new screen, control, menu, and UI revision. Keep this document and the runtime styles in sync.

The design should feel calm, clear, responsive, and comfortable on a phone. Writing stays central. Controls should be easy to find and touch, with enough space to breathe and little visual noise.

## 1. Design principles

The editor's Settings button opens a full-screen Settings page with the shared compact header and a back button. Group Editor font, Saving, Editing, and Display into compact mobile rows. Offer Courier Prime/Courier Prime Sans previews; Auto Save with 30-second, 1-minute, 2-minute, and 5-minute intervals; Autocomplete; Smart Quotes; Auto-match parentheses; Auto (CONT'D); Hide Markup; and Line Focus. Persist device preferences. Autocomplete is off by default and remembers explicit user opt-in; use a compact tappable inline chip with no return-key hint. Other defaults match desktop. Closing returns to the mounted editor; support Android Back and phone/tablet safe areas.

- Use the active theme's canvas, surfaces, and readable text. Boxes have no decorative borders; use surface colors and spacing to define groups.
- Establish hierarchy through spacing, type size, and weight before adding boxes or decoration.
- Keep primary actions obvious and reachable. An export page must always show its export action.
- Group related settings without turning every label and control into a separate heavy card.
- Adapt to phones, tablets, landscape, system bars, display cutouts, and the software keyboard.
- Preserve existing features, values, document behavior, and editor state during UI work.
- Development and production must use the same layout, controls, styles, and motion.
- Disable text selection on interface labels, lists, and help text. Allow native selection in inputs, textareas, and editable content (including formatted editor text); preserve the editor's native selection toolbar and Add to parking action.
- Activity pages have no routine save-status footer. Keep save failures visible when they occur.

## 2. Color

Appearance lives at the top of Settings. Provide two independent single-choice rows: Auto/Light/Dark, then Classic/Pitch/Material. Auto follows live system appearance; explicit Light/Dark stays fixed. Persist both choices on the device. Use the lightweight mobile palettes and shared MUI/CSS tokens across the entire app, editor, menus, dialogs, welcome screen, and Android system bars; do not import the desktop theme engine. Pitch uses a pure white or pure black editor canvas. Material reads Android 12+ system tonal colors, refreshing on resume, with a local fallback on older devices/browser previews. Keep primary and secondary text contrast at least 4.5:1 on app, surface, elevated, hover, and selected backgrounds. Do not introduce low-opacity text as a theme treatment.

Use the CSS variables in `src/index.css`. Match MUI palette values in `src/theme/theme.ts` to these variables when changing the theme.

| Role | CSS variable | Current value |
| --- | --- | --- |
| App canvas | `--bg-app` | `#f4f4f5` |
| Control/card surface | `--bg-surface` | `#ffffff` |
| Elevated surface | `--bg-surface-elevated` | `#ffffff` |
| Primary text | `--text-main` | `#18181b` |
| Secondary text | `--text-muted` | `rgba(0, 0, 0, 0.54)` |
| Subtle border | `--border-color` | `rgba(0, 0, 0, 0.08)` |
| Emphasized border | `--border-strong` | `rgba(0, 0, 0, 0.16)` |
| Primary action | `--accent-color` | `#18181b` |
| Hover/focus wash | `--hover-bg` | `rgba(0, 0, 0, 0.04)` |
| Text selection | `--selection-bg` | `rgba(0, 0, 0, 0.12)` |

Reserve color for meaning: errors, warnings, screenplay scene colors, and document annotations. Use neutral selection surfaces for ordinary menus. Do not add colored vertical accent bars to scene items or lists.

## 3. Typography and icons

### Fonts

- Interface: bundled **Inter**, through `--font-ui`.
- Screenplay editor: bundled **Courier Prime Sans**, through `--font-editor`.
- Indic text: the bundled fallback stack in `--font-editor-indic`.
- Register fonts in `src/fonts.css`; avoid network font dependencies.

### Type scale

| Use | Size | Weight | Line height |
| --- | --- | --- | --- |
| Screen title | 19px | 700 | 1.2 |
| Menu/sheet title | 16px | 700 | 1.25 |
| Primary action | 15px | 600 | 1.2 |
| Setting or option | 14px | 500–600 | 1.35 |
| Compact command/document row | 13px | 500–600 | 1.3 |
| Supporting text | 12px | 400–500 | 1.35 |
| Section/field label | 11px | 700 | 1.35 |
| Editable text field | 16px | 500 | 1.35 |

Use sentence case for titles, buttons, and options. Small section labels may use uppercase with restrained letter spacing. Keep long descriptions readable with wrapping. Truncate filenames and compact single-line metadata with an ellipsis; they must never push adjacent controls outside the screen.

### Icons

Icons should look similar to those in the ActOne Screenplay desktop app. Keep their definitions in `src/components/Icons.tsx`, using one consistent family and stroke weight. Most icons are 18–22px, with 16px reserved for small indicators. Keep icons inside a larger touch target and give icon-only buttons an accessible label.

## 4. Spacing, shape, and elevation

Use a consistent spacing scale: **4, 8, 12, 16, 24, 32px**. Use small optical adjustments only when alignment needs them.

| Element | Standard |
| --- | --- |
| Phone screen side inset | 16px, expanded for safe areas |
| Section separation | 24px |
| Related control gap | 8–12px |
| Card inner padding | 12–16px |
| Setting row height | At least 56px |
| Menu/document row height | At least 48px |
| Action Dock height | 52px; 100px with an expanded second row |
| Dock inset capsule | 38px visible surface with a 44px touch area |
| Icon touch target | At least 44 × 44px |

Use radii by role: **6px** for small badges and grouped toggles, **8px** for menu choices and tabs, **10px** for fields and setting rows, **12px** for primary buttons and format cards, and **14–16px** for floating panels. Use the shared pill shapes for every Action Dock, its text fields, and its round/filled controls; see [Action Dock design language](ACTION_DOCK.md).

Do not draw decorative borders around cards, fields, docks, dropdowns, groups, or pages. Keep boxes and selected fills. Focus indicators, radio/check symbols, the writing cursor, and drag insertion markers retain their functional meaning.

Use shadows only to separate floating layers. A floating panel may use `0 16px 40px rgba(0, 0, 0, 0.16)`. Ordinary fields and setting cards do not need permanent shadows. Prefer opaque menu surfaces over large blurred layers.

## 5. Controls

### Buttons

Primary actions outside Action Docks use the theme accent fill and its paired contrasting text color. Dock actions use the shared neutral filled capsule defined in [ACTION_DOCK.md](ACTION_DOCK.md), matching the editor document-title pill. Secondary actions use a neutral or transparent surface without a decorative border. Keep button labels short, centered, and readable. Disabled and busy states retain the button's size and position. Show progress without moving the surrounding layout.

### Text fields

Use one surface-filled outer field container with a small label above the editable value. The input or textarea inside has a transparent background and no separate border or bevel. Focus uses a visible focus indicator or surface wash. Text entry must never show a heavy inner rectangle.

Keep labels visible after typing. Allow textareas to grow or scroll without covering actions. Use 16px text for editable fields and maintain clear cursor and selection visibility.

### Dropdown choices

Use the shared `SelectField` for Settings and PDF options. The closed field shows its label, current value, and a small downward caret. Choices float over the existing page in an anchored rounded menu, with a restrained shadow, neutral selected row, and checkmark. Opening a menu must not expand the field or shift surrounding content. Flip above the field near the screen bottom, keep the menu within the visible viewport, and scroll long lists inside a bounded area.

Keep every existing option and stored value. Support touch, outside dismissal, and accessible selection state. Android Back closes the menu before closing its page. Avoid the inconsistent Android WebView select modal for these styled settings.

### Switches and grouped toggles

Place a setting label on the left and its control on the right. Labels may wrap; switches must not shrink. Keep grouped formatting controls together, and wrap the row on narrow screens rather than clipping the controls. A selected state must remain clear without relying only on color.

### Focus and accessibility

Text controls show focus on their outer container. Keyboard-operated buttons and menu options need a clear focus state. Do not remove focus feedback without providing an equivalent. Use semantic labels, selected/expanded states, and readable contrast. Respect reduced motion preferences.

## 6. Screen and panel patterns

### Shared Action Dock language

[ACTION_DOCK.md](ACTION_DOCK.md) defines the canonical dock anatomy, tokens, interactions, and component usage for every page and feature. Use `DockSurface`, `DockField`, and `DockButton` from `ActionDock.tsx`. `actionDock.css` owns shell geometry, inset fields, neutral filled actions, typography, focus/hover, and motion. Features may arrange content but must not create alternate dock skins. This covers the editor, command palette, Find/Replace, Navigator, Marker list, Parking search, Task composer, PDF/Screenplay exports, Title Page Apply Changes, and X-Ray section navigation/search.

X-Ray opens from the editor command palette and uses one shared 52px dock for section tabs and in-place search. The analysis page and profile form keep the editor dock's neutral capsule, inset field, and touch target styling.

### Export pages

Use a full-height column with three stable regions: a compact header, a scrollable settings body, and a visible bottom action bar. PDF pages also have a compact three-column tab strip beneath the header.

The settings body must have `min-height: 0` and its own vertical scrolling. The header, tabs, and footer must not shrink. Give the footer an opaque surface and safe-area padding. Long content, landscape orientation, or the software keyboard must not push the export button outside the available frame.

Keep form content centered with a maximum width around 680–720px on tablets. Tabs divide the available width equally and fit on narrow phones. Use neutral filled tabs rather than heavy underlines. Switching a tab must not change the placement of the page header or action bar.

### Title Page editor

Open Edit Title Page from the command palette as a full-screen Form-only page. Prefill Title, Author, Credit, Source, Notes, Contact, and Draft Date from the active screenplay's existing Fountain title page. Use surface-filled fields without borders, a compact back/Clear header, and an Apply Changes bottom Action Dock above the keyboard. Notes and Contact support consecutive multiline text. Use one column on phones and two on tablets, with Notes/Contact spanning the width. Preserve custom metadata, the screenplay body, selection, and undo history. Clear stays local until applied; Back cancels uncommitted changes. There is no Raw tab.

### Command palette

All commands groups the available mobile commands under desktop-style category headings: File, Edit, Navigation, View, and Format. Omit empty groups, preserve command order within each group, and keep headings compact with readable secondary text. Do not show a results count. Activity pages remain available from Activity Buttons rather than the command palette. Format includes Edit Title Page.

The editor dock expands into a compact search surface. Results appear directly above it in a floating panel with a small title/count header and a scrolling list. The input, result rows, and action icons share consistent spacing and touch targets.

Use the shared inset dock capsule and focus wash for command search, matching all other dock text fields. Keep the input itself free of black outlines or native bevels. Bound the results panel to the available viewport, including when the keyboard is open. Use an opaque panel and a simple dimmed backdrop to keep rendering light.

### Find and Replace

The Edit command **Find in screenplay** transforms the existing Action Dock in place into a single Find row. Keep exactly the shared dock's 52px height, width, pill shape, position, surface, and shadow. Do not create a separate Find shell. Place a Replace expansion chevron, the query with a compact match counter, Previous/Next, and an overflow menu in this row. The menu contains Match case, Whole word, and Close find. Keep the screenplay mounted and interactive without a backdrop. Prefill a single-line selection; otherwise start empty. Highlight visible matches with a stronger current match treatment. Navigation retains field focus and scrolls matches above the keyboard and dock.

Replace extends the same Action Dock upward from 52px to 100px, sharing one continuous surface and shadow. Keep Find anchored at the bottom and reveal the replacement input, Replace next icon, and All action above it. Animate height, replacement opacity/translation, and the chevron rotation over 240ms with a gentle ease-out; disable motion for reduced-motion preferences. Keep the collapsed tier mounted for exit animation but inert and hidden from accessibility. Use round button feedback, no persistent filled expansion highlight, and a soft field focus wash. Confirmation temporarily replaces the Replace row with the query/replacement/count summary and Cancel/Replace all actions; it never adds another tier. A small floating Undo notice also leaves the dock size unchanged. Collapse retains both inputs. Replace next replaces the highlighted match and advances; empty replacement deletes it. Each replacement action is an isolated undo step. Block replacement during composition and while results are stale. Recalculate matches after edits and undo. Back dismisses confirmation/options, then field focus/keyboard, then search. Escape dismisses confirmation/options before search. Closing clears highlights and restores the ordinary Action Dock controls without changing document selection. Use 44px touch targets and 16px inputs. This phase supports the active screenplay; full results and selected replacement are deferred.

### Project drop-up

Anchor the panel above the document dock with safe side insets. Show the project name and file count in a compact header. Only the document list scrolls; the New Document action stays visible at the bottom.

Use a soft neutral selected row, compact document-type badges, and a check for the current document. Keep long names contained. Preserve the existing enabled/disabled behavior of each document type. Avoid heavy black selected cards, large blur effects, and decorative separators between every row.

### Activity Buttons

The leftmost editor dock control opens a vertical stack of five round Activity Buttons: Scene Navigator, Marker list, Notepad, Parking, and Tasks. Use the matching desktop Phosphor icons, 48px opaque neutral circles, 8px gaps, and small readable labels beside the circles. All five open their respective full-screen pages. Closing a page returns to the existing editor without recreating it.

Animate the circles from the trigger with transform and opacity: 180ms entrances staggered by 12ms, using `cubic-bezier(0.25, 1, 0.5, 1)`, with no bounce. Collapse them toward the trigger on dismissal. Remove movement and delays for reduced motion. Keep the stack scrollable in short viewports, preserve editor focus on touch, and support keyboard navigation, Escape, outside dismissal, and dismissal when another dock control opens.

### Marker list, Notepad and Parking

These pages use the same compact, safe-area-aware full-screen layout on phones and tablets. Keep touch controls at least 44px and bound scrolling to the resized app frame. Android Back closes marker filters before the page. Do not add desktop keyboard navigation or shortcuts to these pages.

Marker list follows Scene Navigator's compact outlined rows: neutral surfaces with 12px corners and 6px gaps, small line/scene badges, inline scene or section context, and rectangular storyline tags. Put marker color on the line badge; do not use colored row backgrounds or vertical accent bars. Use the bottom floating search/filter dock, color filters with counts in a floating panel, and tapping to return to the source line.

Tasks mirrors desktop: an add field with a plus button, pending rows with circle controls and Pending badges, and an expandable Completed group with checked circles, struck-through text, and Completed badges. Place the add field and plus button in the bottom Action Dock, above the software keyboard, with the list starting at the top and enough bottom scroll space to reveal the last row above the dock. Tapping a row toggles completion; each row has a separate delete control. Keep touch targets at least 44px, use the desktop ClipboardText icon, and save tasks per screenplay in the bundle's `todos.json`. Do not add desktop keyboard navigation.

Notepad uses a plain, labeled, multiline writing surface with 16px text and a subtle focus treatment. Notes belong to the active screenplay and are saved inside the `.actone` bundle, using the desktop filename-keyed `notepad.json` format.

Parking shows parked passages, Insert at cursor and Delete actions, a shared floating search Action Dock, and on-screen Undo/Redo. There is no Add to parking control on this page. Select text in the screenplay and hold the selection to use Add to parking in Android's existing selected-text menu alongside its standard actions. Move the exact selection into parking; keep its whitespace and formatting. Insert removes the item from parking. Adding, inserting, and deleting each form one undo step covering both text and parking data. Save each screenplay's items inside the bundle's desktop-compatible `parking.json`. Persist notes and parking after a short idle period and when closing their pages.

### Welcome and editor

The welcome screen uses a centered ActOne mark, a clear primary action, understated secondary actions, and a simple recent-project list. Favor open spacing over extra boxed sections.

Editor controls float above the writing surface without changing screenplay geometry. Preserve focus, selection, undo history, IME composition, and existing visibility behavior when styling the dock or header. Keep screenplay formatting separate from source text.

### Rail

The editor's Rail is a temporary scene scrubber at the right edge, revealed after roughly one viewport of manual scrolling and dismissed after scrolling stops. Show one solid tick per scene with equal contrast throughout the track; emphasize the current scene by width, without fading other ticks. Use a 44px touch area, keep the visible marks slim, and avoid the header, bottom dock, and system insets. Dragging previews the scene number and heading and scrolls toward the latest scene target with one animation loop. Never move the writing selection, focus, or undo history. Respect reduced motion and stop immediately on cancellation or resumed writing. Keep the name Rail; page-based stops may be added later.

### Scene Navigator

Open Scene Navigator as a full-screen page inside the app, like export pages, on both phones and tablets. Keep the editor mounted underneath so its selection, composition state, and undo history survive. Use a compact safe-area header, search/filter toolbar, independently scrolling outline, and a stable bottom bar for Undo/Redo and the gesture hint. Center the outline within 960px on tablets.

Keep the desktop outline anatomy: a continuous list, indented sections, scene-number badges, readable synopses beneath their owner, and small rectangular storyline tags. Use approximately 48px scene rows with 2px gaps; allow long headings and optional details to grow naturally. Keep action and collapse targets at least 44px. Put scene color on the number badge, never on a vertical accent bar. Use a neutral wash for the current row and restrained section typography.

Filters offer scene colors and storylines with counts, combine with search, and remain visible as removable active filters. Display options toggle sections, scenes, synopses, and storyline tags and offer Small/Normal/Large outline text. Expand and collapse sections directly in the list; do not duplicate these controls as Expand all/Collapse all options. On phones, open options in bounded bottom panels with their own scrolling; tablets use a narrower panel on the right.

Hold a scene or section row still for 400ms, then drag it; there is no drag handle. Moving before the hold activates must continue ordinary scrolling. Show a small floating heading preview, before/after insertion lines, an inside-section highlight, and a root drop target. Hovering a collapsed section while dragging expands it; proximity to list edges scrolls. Escape, touch cancellation, or Back cancels the drag. Keep the list at its current scroll position after moves and filter changes. A row's actions also provide an accessible Move destination panel and Copy scene for scenes.

Moving a section carries its entire subtree and adjusts Fountain section depths. Moving a scene carries its complete text, synopsis, and metadata. Preserve editor selections with their source text and make each move one undo step. A scene or synopsis tap closes Navigator and navigates to that source line. Support keyboard row navigation, section expansion, Enter to jump, focus containment, reduced motion, and Back/Escape dismissing the current options panel before the page.

## 7. Motion and performance

Motion should explain where a surface came from and respond promptly to touch.

| Interaction | Duration | Treatment |
| --- | --- | --- |
| Press feedback | 120–160ms | Small scale change, generally 0.985 for large controls |
| Color/focus feedback | 150–160ms | Color, border color, or a faint shadow |
| Menu entrance | 180–220ms | Opacity with 8–12px vertical translation |
| Full-page entrance | About 220ms | Opacity with a small vertical translation |

Use `cubic-bezier(0.25, 1, 0.5, 1)` for surface motion. Avoid large bounce effects, dramatic scaling, and long delays. Animate transform and opacity for entrances. Avoid `transition: all`, continuously animated shadows or blur, and animations that repeatedly recalculate layout.

Reduced motion removes decorative movement and unnecessary delays. Keep feedback immediate. Do not animate the editor cursor, selection, screenplay row positions, or typewriter scrolling through decorative easing.

## 8. Android layout and release parity

- Use the actual app frame height through `--app-height`, with `100dvh` as the fallback.
- Respect system bars, cutouts, safe areas, and Android's resized WebView when the keyboard opens.
- Use flexible widths, `min-width: 0`, wrapping, and bounded scrolling instead of fixed phone dimensions.
- Keep essential layout and control resets in static CSS. MUI runtime styles must not be the only source of core geometry.
- Keep global resets low in specificity so component backgrounds, borders, padding, and margins remain effective. The custom button reset uses `:where(...)` for this reason.
- Explicitly normalize buttons, text inputs, textareas, SVGs, radios, and interactive surfaces so Android user-agent styles cannot introduce native bevels or unexpected sizing.
- Do not isolate MUI or Emotion into asynchronous chunks. Preserve the release-style contract tests.
- Use bundled assets and fonts. Avoid adding heavy animation dependencies for simple UI transitions.

## 9. Implementation references and review

| Concern | Runtime source |
| --- | --- |
| Theme colors, global resets, editor frame | `src/index.css` |
| MUI palette and component defaults | `src/theme/theme.ts` |
| Bundled fonts | `src/fonts.css` |
| Shared export layout | `src/components/exportPage.css` |
| Screenplay export controls | `src/components/screenplayExport.css` |
| PDF settings and choice fields | `src/components/pdf/pdfExport.css`, `src/components/SelectField.tsx`, `selectField.css` |
| Command search surface | `src/components/commandPaletteDock.css` |
| Project documents panel | `src/components/documentDropdownMenu.css` |
| Activity Buttons | `src/components/ActivityButtons.tsx`, `activityButtons.css` |
| Scene Navigator | `src/components/navigator/SceneNavigatorPage.tsx`, `sceneNavigator.css` |

Before completing UI work, check spacing, long labels, narrow widths, keyboard space, scrolling boundaries, focus states, disabled/busy states, reduced motion, and action visibility. Run the relevant automated tests plus typecheck, lint, and the production build. Follow `AGENTS.md` for verification limits; manual device testing belongs to the user.

When a design rule changes, update this guide and its corresponding runtime styles together. Do not introduce a second visual language for a new screen.
