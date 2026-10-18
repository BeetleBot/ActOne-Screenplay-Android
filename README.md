# ActOne Mobile

Browser-first screenplay editor prototype. Opens directly into an empty editable draft with live Fountain layout, visible markup, bold, italic, underline, highlighting, smart Enter, and keyboard undo/redo. No Tab cycling.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. To try a phone browser, use the computer's LAN address and Vite port on the same network; local firewall access may be required. Android Studio is not needed for browser testing.

**This milestone keeps the draft in memory only. Refreshing or closing the page loses it.** `.actone` persistence and touch formatting controls are subsequent milestones.

Examples to type:

```fountain
INT. HOUSE - NIGHT

Rain hits the windows. An **urgent** knock.

MAYA
I heard *something*.
(quietly)
Keep the _door_ ==locked==.
```

Use `@` to force a character cue (including Tamil names), `.` to force a heading, `!` for action, and `>` for a transition. Smart Enter separates completed blocks, while a character cue and parenthetical lead directly into dialogue. Pressing Tab leaves the editor rather than cycling screenplay elements. Native editing, selection and paste are retained.

Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` before delivery. See `docs/DESIGN.md` and `docs/IMPLEMENTATION.md` for layout and behavior details.
