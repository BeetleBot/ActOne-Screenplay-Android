import { EditorSelection, EditorState } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { lineTypesField, LINE_CHARACTER, LINE_DUAL_CHARACTER } from "./fountainSyntax";
import { continueParenthetical } from "./fountainCommands";
import type { EditorPreferences } from "../components/settings/editorPreferences";
import "./writingAssistance.css";

/** Desktop quote rules, mapped against the resulting transaction for safe replacement. */
export const smartQuotes = EditorState.transactionFilter.of((tr) => {
  if (!tr.isUserEvent("input.type") || tr.isUserEvent("input.type.compose") || !tr.docChanged) return tr;
  const changes: { from: number; to: number; insert: string }[] = [];
  tr.changes.iterChanges((fromA, _toA, fromB, toB, inserted) => {
    const text = inserted.toString();
    if (text !== '"' && text !== "'") return;
    const opening = fromA === 0 || /\s/.test(tr.startState.sliceDoc(fromA - 1, fromA));
    changes.push({ from: fromB, to: toB, insert: text === '"' ? opening ? "“" : "”" : opening ? "‘" : "’" });
  });
  return changes.length ? [tr, { changes, sequential: true }] : tr;
});

export function matchParenthesis(view: EditorView, text: string, enabled: boolean): boolean {
  if (!enabled || view.composing || view.state.readOnly || !view.state.selection.main.empty) return false;
  const { state } = view;
  const pos = state.selection.main.head;
  const line = state.doc.lineAt(pos);
  const type = state.field(lineTypesField)[line.number - 1];
  // Character extensions remain open for autocomplete, as on desktop.
  if (type === LINE_CHARACTER || type === LINE_DUAL_CHARACTER) return false;
  if (text === ")" && state.sliceDoc(pos, pos + 1) === ")") {
    view.dispatch({ selection: EditorSelection.cursor(pos + 1) });
    return true;
  }
  if (text !== "(") return false;
  if (state.sliceDoc(pos, pos + 1) === ")") {
    view.dispatch({ selection: EditorSelection.cursor(pos + 1) });
    return true;
  }
  view.dispatch({ changes: { from: pos, insert: "()" }, selection: EditorSelection.cursor(pos + 1), userEvent: "input.type" });
  return true;
}

export function assistedInput(view: EditorView, from: number, to: number, text: string, preferences: EditorPreferences): boolean {
  if (from !== view.state.selection.main.from || to !== view.state.selection.main.to || view.composing || view.state.readOnly) return false;
  if (text === "(" && continueParenthetical(view)) {
    if (preferences.matchParenthesesEnabled) {
      const pos = view.state.selection.main.head;
      // Combine the closing parenthesis with the same typing history event.
      view.dispatch({ changes: { from: pos, insert: ")" }, selection: { anchor: pos }, userEvent: "input.type" });
    }
    return true;
  }
  return matchParenthesis(view, text, preferences.matchParenthesesEnabled);
}

export const lineFocus = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(view: EditorView) { this.decorations = this.build(view); }
  build(view: EditorView) {
    const line = view.state.doc.lineAt(view.state.selection.main.head);
    return Decoration.set([Decoration.line({ class: "cm-focused-writing-line" }).range(line.from)]);
  }
  update(update: ViewUpdate) { if (update.docChanged || update.selectionSet) this.decorations = this.build(update.view); }
}, { decorations: (value) => value.decorations });

// beforeinput keeps matching available to Android keyboards that bypass keymaps.
export function assistedBeforeInput(view: EditorView, event: InputEvent, preferences: EditorPreferences): boolean {
  if (!event.cancelable || event.isComposing || view.composing || event.inputType !== "insertText" || !event.data) return false;
  if (!assistedInput(view, view.state.selection.main.from, view.state.selection.main.to, event.data, preferences)) return false;
  event.preventDefault();
  return true;
}

