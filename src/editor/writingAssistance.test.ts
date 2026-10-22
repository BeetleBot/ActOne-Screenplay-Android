import { Compartment, EditorState, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history, undo } from "@codemirror/commands";
import { afterEach, describe, expect, it } from "vitest";
import { defaultEditorPreferences } from "../components/settings/editorPreferences";
import { lineTypesField } from "./fountainSyntax";
import { assistedBeforeInput, assistedInput, lineFocus, smartQuotes } from "./writingAssistance";
import { acceptSuggestion, cachedCharactersField, cachedLocationsField, computeSuggestion, touchAutocomplete } from "./inlineAutocomplete";

Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();
const cleanup: (() => void)[] = [];
afterEach(() => cleanup.splice(0).forEach((dispose) => dispose()));

function editor(doc: string, extras = []) {
  const parent = document.createElement("div"); document.body.append(parent);
  const view = new EditorView({ parent, state: EditorState.create({ doc, selection: { anchor: doc.length }, extensions: [lineTypesField, history(), ...extras] }) });
  cleanup.push(() => { view.destroy(); parent.remove(); });
  return view;
}

describe("mobile writing assistance", () => {
  it("converts opening/closing quotes in one undoable transaction and leaves paste/composition alone", () => {
    let state = EditorState.create({ doc: "Say ", extensions: [smartQuotes] });
    state = state.update({ changes: { from: 4, insert: '"' }, userEvent: "input.type" }).state;
    expect(state.doc.toString()).toBe("Say “");
    state = state.update({ changes: { from: 5, insert: 'word"' }, userEvent: "input.paste" }).state;
    expect(state.doc.toString()).toBe('Say “word"');
    state = state.update({ changes: { from: state.doc.length, insert: "'" }, userEvent: "input.type.compose" }).state;
    expect(state.doc.toString()).toBe('Say “word"\'');
    const view = editor("Say ");
    view.dispatch({ effects: StateEffect.appendConfig.of(smartQuotes) });
    view.dispatch({ changes: { from: 4, insert: '"' }, selection: { anchor: 5 }, userEvent: "input.type" });
    expect(view.state.selection.main.head).toBe(5);
    undo(view);
    expect(view.state.doc.toString()).toBe("Say ");
  });

  it("pairs parentheses from Android beforeinput, skips an existing close, and respects the toggle", () => {
    const view = editor("Action ");
    const event = new InputEvent("beforeinput", { cancelable: true, inputType: "insertText", data: "(" });
    expect(assistedBeforeInput(view, event, defaultEditorPreferences)).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(view.state.doc.toString()).toBe("Action ()");
    const pos = view.state.selection.main.head;
    expect(assistedInput(view, pos, pos, ")", defaultEditorPreferences)).toBe(true);
    expect(view.state.selection.main.head).toBe(pos + 1);
    expect(assistedInput(view, pos + 1, pos + 1, "(", { ...defaultEditorPreferences, matchParenthesesEnabled: false })).toBe(false);
    const ime = new InputEvent("beforeinput", { cancelable: true, inputType: "insertText", data: "(", isComposing: true });
    expect(assistedBeforeInput(view, ime, defaultEditorPreferences)).toBe(false);
  });

  it("leaves character extensions open for completion and continues a parenthetical", () => {
    const character = editor("JOHN");
    expect(assistedInput(character, 4, 4, "(", defaultEditorPreferences)).toBe(false);
    const view = editor("JOHN\nHello.\n\n");
    const pos = view.state.doc.length;
    expect(assistedInput(view, pos, pos, "(", defaultEditorPreferences)).toBe(true);
    expect(view.state.doc.toString()).toBe("JOHN\nHello.\n()");
    expect(view.state.sliceDoc(view.state.selection.main.head, view.state.selection.main.head + 1)).toBe(")");
    undo(view);
    expect(view.state.doc.toString()).toBe("JOHN\nHello.\n\n");
  });

  it("accepts desktop character/location suggestions by touch and can disable assistance without losing undo", () => {
    const compartment = new Compartment();
    const view = editor("INT. HOUSE - DAY\n\nINT. H");
    view.dispatch({ effects: StateEffect.appendConfig.of(compartment.of([cachedCharactersField, cachedLocationsField, touchAutocomplete, lineFocus])) });
    const original = view.state.doc.toString();
    const suggestion = computeSuggestion(view.state)!;
    expect(acceptSuggestion(view, suggestion)).toBe(true);
    expect(view.state.doc.toString()).toBe("INT. HOUSE - DAY\n\nINT. HOUSE - ");
    view.dispatch({ effects: compartment.reconfigure([]) });
    undo(view);
    expect(view.state.doc.toString()).toBe(original);
    expect(computeSuggestion(view.state)).toBeNull();
  });
});
