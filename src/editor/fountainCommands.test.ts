import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { describe, expect, it } from "vitest";
import { lineTypesField } from "./fountainSyntax";
import { continueParenthetical, screenplayTextInput, smartEnter, smartEnterTransaction, softwareEnter } from "./fountainCommands";
import { updateSceneNumbers } from "../parser/FountainParser";

function stateAtEnd(text: string) {
  return EditorState.create({ doc: text, selection: EditorSelection.cursor(text.length), extensions: [lineTypesField] });
}

describe("smart screenplay Enter", () => {
  it.each(["INT. HOUSE - NIGHT", "Rain hits the roof.", "MAYA\nHello.", ">CUT TO:"])(
    "adds a separating blank line after %s", text => {
      const state = stateAtEnd(text);
      const spec = smartEnterTransaction(state)!;
      const next = state.update(spec).state;
      expect(next.doc.toString()).toBe(text + "\n\n");
      expect(next.selection.main.head).toBe(next.doc.length);
    },
  );

  it.each(["", "MAYA", "MAYA\n(quietly)"])("keeps normal Enter for %s", text => {
    expect(smartEnterTransaction(stateAtEnd(text))).toBeNull();
  });

  it("keeps normal line splits and selection replacement", () => {
    const state = stateAtEnd("Rain falls.");
    expect(smartEnterTransaction(state.update({ selection: { anchor: 4 } }).state)).toBeNull();
    expect(smartEnterTransaction(state.update({ selection: { anchor: 0, head: 4 } }).state)).toBeNull();
  });

  it("exits a parenthetical before its closing bracket", () => {
    const state = stateAtEnd("MAYA\n(quietly)");
    const beforeClose = state.update({ selection: { anchor: state.doc.length - 1 } }).state;
    const next = beforeClose.update(smartEnterTransaction(beforeClose)!).state;
    expect(next.doc.toString()).toBe("MAYA\n(quietly)\n");
  });

  it("handles software Enter once and never intercepts composition", () => {
    const view = new EditorView({ state: stateAtEnd("Rain falls.") });
    const composition = new InputEvent("beforeinput", { inputType: "insertParagraph", isComposing: true, cancelable: true });
    expect(softwareEnter(view, composition)).toBe(false);
    expect(view.state.doc.toString()).toBe("Rain falls.");
    const event = new InputEvent("beforeinput", { inputType: "insertParagraph", cancelable: true });
    expect(softwareEnter(view, event)).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(view.state.doc.toString()).toBe("Rain falls.\n\n");
    expect(smartEnter(view)).toBe(false);
    view.destroy();
  });

  it("does not duplicate edits for a noncancelable beforeinput", () => {
    const view = new EditorView({ state: stateAtEnd("Rain falls.") });
    const event = new InputEvent("beforeinput", { inputType: "insertParagraph" });
    expect(softwareEnter(view, event)).toBe(false);
    expect(view.state.doc.toString()).toBe("Rain falls.");
    const pos = view.state.doc.length;
    expect(screenplayTextInput(view, pos, pos, "\n")).toBe(true);
    expect(view.state.doc.toString()).toBe("Rain falls.\n\n");
    view.destroy();
  });

  it("rejoins a parenthetical to dialogue after smart Enter", () => {
    const view = new EditorView({ state: stateAtEnd("MAYA\nHello.\n\n") });
    expect(continueParenthetical(view)).toBe(true);
    expect(view.state.doc.toString()).toBe("MAYA\nHello.\n(");
    expect(view.state.selection.main.head).toBe(view.state.doc.length);
    view.destroy();
  });

  it("leaves normal text and action parentheticals to native input", () => {
    const view = new EditorView({ state: stateAtEnd("An action.\n\n") });
    expect(continueParenthetical(view)).toBe(false);
    const pos = view.state.doc.length;
    expect(screenplayTextInput(view, pos, pos, "வணக்கம்")).toBe(false);
    view.destroy();
  });

  it("renumbers scene headings and clears scene numbers", () => {
    const input = [
      "Title: Test",
      "",
      "INT. CAFE - DAY #10A#",
      "",
      "Action line.",
      "",
      "EXT. STREET - NIGHT",
    ].join("\n");

    const renumbered = updateSceneNumbers(input, true);
    expect(renumbered).toBe([
      "Title: Test",
      "",
      "INT. CAFE - DAY #1#",
      "",
      "Action line.",
      "",
      "EXT. STREET - NIGHT #2#",
    ].join("\n"));

    expect(updateSceneNumbers(renumbered, false)).toBe([
      "Title: Test",
      "",
      "INT. CAFE - DAY",
      "",
      "Action line.",
      "",
      "EXT. STREET - NIGHT",
    ].join("\n"));
  });
});
