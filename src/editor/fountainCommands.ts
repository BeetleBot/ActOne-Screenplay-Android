import { EditorSelection, type EditorState, type TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { isDialogueType, lineTypesField, needsBlankAfterEnter } from "./fountainSyntax";

// Adapted from desktop fountainEnterHandler. Shared by hardware and software input.
export function smartEnterTransaction(state: EditorState): TransactionSpec | null {
  const selection = state.selection.main;
  if (!selection.empty || state.selection.ranges.length !== 1) return null;
  const pos = selection.head;
  const line = state.doc.lineAt(pos);
  if (pos !== line.to) {
    if (line.text.substring(pos - line.from).trim() !== ")") return null;
    return {
      changes: { from: pos, to: line.to, insert: ")\n" },
      selection: EditorSelection.cursor(pos + 2),
      userEvent: "input.type",
      scrollIntoView: true,
    };
  }
  const type = state.field(lineTypesField)[line.number - 1];
  if (!line.text.trim() || !needsBlankAfterEnter(type)) return null;
  return {
    changes: { from: pos, insert: "\n\n" },
    selection: EditorSelection.cursor(pos + 2),
    userEvent: "input.type",
    scrollIntoView: true,
  };
}

export function smartEnter(view: EditorView): boolean {
  if (view.composing) return false;
  const transaction = smartEnterTransaction(view.state);
  if (!transaction) return false;
  view.dispatch(transaction);
  return true;
}

export function softwareEnter(view: EditorView, event: InputEvent): boolean {
  if (!event.cancelable || event.isComposing || view.composing ||
      (event.inputType !== "insertParagraph" && event.inputType !== "insertLineBreak")) return false;
  if (!smartEnter(view)) return false;
  event.preventDefault();
  return true;
}

export function continueParenthetical(view: EditorView): boolean {
  if (view.composing || !view.state.selection.main.empty) return false;
  const state = view.state;
  const pos = state.selection.main.head;
  const line = state.doc.lineAt(pos);
  if (pos !== line.from || line.text.trim() || line.number < 3) return false;
  const previous = state.doc.line(line.number - 1);
  if (previous.text.trim() || !isDialogueType(state.field(lineTypesField)[line.number - 3])) return false;
  view.dispatch({
    changes: { from: previous.from, to: pos, insert: "(" },
    selection: { anchor: previous.from + 1 },
    userEvent: "input.type",
    scrollIntoView: true,
  });
  return true;
}

// Some mobile input arrives as a DOM diff rather than a cancelable beforeinput.
export function screenplayTextInput(view: EditorView, from: number, to: number, text: string): boolean {
  if (view.composing || from !== view.state.selection.main.from || to !== view.state.selection.main.to) return false;
  if (text === "\n") return smartEnter(view);
  if (text === "(") return continueParenthetical(view);
  return false;
}
