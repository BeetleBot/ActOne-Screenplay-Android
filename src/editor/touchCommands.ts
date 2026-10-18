import type { EditorView } from "@codemirror/view";
import { toggleInlineMarker } from "./formatUtils";
import { lineTypesField } from "./fountainSyntax";

export function formatSelection(view: EditorView | null, marker: string) {
  if (!view || view.composing) return;
  const selection = view.state.selection.main;
  if (!selection.empty) toggleInlineMarker(view, marker);
  else {
    view.dispatch({ changes: { from: selection.head, insert: marker + marker },
      selection: { anchor: selection.head + marker.length }, userEvent: "input" });
  }
  view.focus();
}

export type ScreenplayElement = "Action" | "Scene" | "Character" | "Parenthetical" | "Transition";
export function setElement(view: EditorView | null, element: ScreenplayElement) {
  if (!view || view.composing) return;
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  const types = view.state.field(lineTypesField);
  const type = types[line.number - 1];
  let clean = line.text.trim().replace(/^(!!|[.@!>~])\s*/, "");
  if (type === 13 || type === 16) clean = clean.replace(/^\(/, "").replace(/\)$/, "");
  let insert = clean;
  if (element === "Scene") insert = `.${clean}`;
  if (element === "Character") insert = `@${clean}`;
  if (element === "Action") insert = `!${clean}`;
  if (element === "Transition") insert = `>${clean}`;
  if (element === "Parenthetical") insert = `(${clean})`;
  // Characters and headings require separation from an existing dialogue block.
  const separator = (element === "Character" || element === "Scene") && line.number > 1 && view.state.doc.line(line.number - 1).text.trim() ? "\n" : "";
  view.dispatch({ changes: { from: line.from, to: line.to, insert: separator + insert },
    selection: { anchor: line.from + separator.length + insert.length - (element === "Parenthetical" ? 1 : 0) },
    userEvent: "input", scrollIntoView: true });
  view.focus();
}
