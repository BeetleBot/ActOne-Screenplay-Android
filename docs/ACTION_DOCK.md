# Action Dock design language

The default editor Action Dock is the reference for every dock in ActOne Android. All variants use the same floating surface, inset capsules, round actions, text treatment, and feedback. A page changes the content of the dock, not its visual language.

The runtime source of truth is `src/components/actionDock.css`. Shared components live in `src/components/ActionDock.tsx`. This document complements `DESIGN.md`.

## Anatomy

1. **Surface:** one opaque, floating 52px pill with one shadow and safe-area-aware positioning.
2. **Capsule:** a soft neutral 38px inset surface for a document title, editable value, or primary page action.
3. **Round action:** an unfilled 44px control with a centered icon. Selected tools use a neutral wash and an explicit badge, check, or pressed state.
4. **Extension:** another row inside the same surface. The shell grows upward while the bottom row stays anchored.
5. **Attached panel:** an opaque menu or results list 8px above the dock. It scrolls independently and uses the shared panel radius and shadow.

Every dock has the same horizontal inset and maximum width. The editor document title, Navigator search, Find field, replacement field, Task composer, and export action all share the inset capsule treatment.

## Tokens

| Property | Token | Value |
| --- | --- | --- |
| Resting height | `--dock-height` | 52px |
| Two-row height | `--dock-expanded-height` | 100px |
| Maximum width | `--dock-max-width` | 540px |
| Viewport inset | `--dock-inset` | 14px, expanded for safe areas |
| Shell padding | `--dock-padding-y`, `--dock-padding-x` | 4px / 6px |
| Icon target | `--dock-control-size` | 44px |
| Visible inset capsule | `--dock-field-height` | 38px |
| Capsule side padding | `--dock-field-padding` | 14px |
| Capsule side margin | `--dock-field-margin` | 6px |
| Expanded shell corners | `--dock-radius` | 26px |
| Capsules and round buttons | `--dock-pill-radius` | 9999px |
| Document/action label | `--dock-label-size` | 12px, weight 600 |
| Editable value and placeholder | `--dock-input-size` | 16px, weight 500 |
| Counts and supporting text | `--dock-meta-size` | 11px |
| Expansion and rotation | `--dock-duration`, `--dock-ease` | 240ms, gentle ease-out |

`--dock-surface`, `--dock-field-surface`, `--dock-field-focus`, `--dock-feedback`, `--dock-text`, and `--dock-secondary-text` resolve to the active appearance palette. Never hard-code a dock's white, black, gray, or success color in a feature.

The shadow belongs to the outer surface only. Fields and buttons have no decorative borders, permanent inner shadows, blur, or bevels. Status success uses the existing semantic success colors.

## Fields and actions

Fields use the same neutral capsule as the editor document title. Inputs stay transparent inside it, with no second rectangle or native outline. Focus changes the outer capsule's surface; keyboard focus on buttons uses a visible ring. Long values scroll inside their field, and long document labels truncate without pushing icons off-screen.

The 38px visible capsules retain 44px touch areas: editable inputs extend to the shared target height, and filled buttons have transparent hit extensions. Icon-only controls always have accessible labels. Use 18–22px icons from the shared icon module.

Primary dock actions use a neutral filled capsule, matching the document-title pill, with a clear verb and optional leading icon. This applies to Export PDF, Export Screenplay, and Apply Changes. Loading and disabled states keep the same geometry. Busy actions show progress, and completed actions may use the semantic success surface.

Hover is available only for a fine pointer that supports hover. Touch presses use the same neutral wash and a restrained 0.96 scale. Expanding a tool does not leave a dark or rectangular hover block behind. Selection is expressed through `aria-pressed` plus a badge/check where appropriate; expansion uses `aria-expanded` and the relevant content.

## Components

- `DockSurface` owns the shell, position, safe areas, typography, shadow, and motion.
- `DockField` owns the capsule and native-input styling. Supply the input's accessible label and existing event handlers.
- `DockButton` owns round/filled action styles, accessible labels, pressed feedback, disabled feedback, and keyboard focus. Use `tone="primary"` for a filled action and `icon` for an icon-only action.
- `ActionDock` owns editor behavior and command search. Its `content` slot transforms that same mounted surface for Find and Replace.
- `NavigatorActionDock` combines the shared controls for search, filtering, and display options.
- `ButtonActionDock` combines the shared controls for export/apply actions and busy/success states.

```tsx
<DockSurface label="Task actions">
  <DockField>
    <input aria-label="New task" placeholder="Add a task…" />
  </DockField>
  <DockButton label="Add task" icon="plus" onClick={addTask} />
</DockSurface>
```

Feature styles may position a panel, arrange a row, or animate an extension. They must not redefine the dock surface, field fill, control radius, input typography, touch size, or hover treatment. Change the common tokens/components when the design needs to evolve.

## Coverage

| Feature | Shared presentation |
| --- | --- |
| Resting editor | Round Activity/command controls and the inset document capsule |
| Command palette | Shared input capsule and round All/Close controls; attached results panel |
| Find and Replace | Same editor surface; 52px Find mode expanding to 100px with Replace |
| Scene Navigator | Filter/search/display controls with a count badge |
| Marker list | Floating filter/search dock with an attached color panel |
| Parking | Floating search dock; list content clears the bottom controls |
| Tasks | Shared input capsule and Add control |
| PDF / Screenplay export | Shared filled action with progress and success states |
| Title Page | Shared Apply Changes action |

## Motion, keyboard, and layout

The shell expands upward with height, opacity, and transform transitions; do not bounce or create another shadow for an extension. Keep extension controls mounted for exit animation, but make collapsed controls inert and hidden from accessibility. Return focus to the remaining field when collapsing a focused extension. Reduced-motion preferences remove movement and delays.

Use the resized app frame and existing safe-area offsets so the dock remains above the software keyboard. Reserve list/editor scroll space for the full visible dock height. Attached panels must stay within the available viewport and scroll internally. Native input composition, editor selection, undo, action handlers, and per-document state must survive styling changes.

Keep production WebView resets static. Verify shared-control changes through the app's automated tests, type checking, lint, and production build, following repository verification instructions.
