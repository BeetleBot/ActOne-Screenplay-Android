import { describe, it, expect, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { fixFormatting } from "./fixFormatting";
import { computeSuggestion, cachedCharactersField, cachedLocationsField, acceptSuggestion } from "../editor/inlineAutocomplete";
import { lineTypesField } from "../editor/fountainSyntax";

describe("Verification: Fix Formatting & Character Autocomplete Port", () => {
  describe("Fix Formatting integration verification", () => {
    it("cleans dialogue spacing, trims syntax and notes, and consolidates blank lines", () => {
      const rawScreenplay = [
        "Title: THE RETURN",
        "Author: Writer",
        "",
        "",
        "",
        ". INT. LIVING ROOM - NIGHT",
        "",
        "",
        "# ACT 1",
        "",
        "JOHN",
        "",
        "(whispering)",
        "",
        "Are you awake?",
        "",
        "",
        "SARAH",
        "",
        "Yes [[ quietly ]].",
      ].join("\n");

      const report = fixFormatting(rawScreenplay);

      // Verify report numbers
      expect(report.totalChanges).toBeGreaterThan(0);
      expect(report.dialogueSpacesCleaned).toBeGreaterThan(0);
      expect(report.syntaxPrefixesTrimmed).toBe(2); // . INT. -> .INT. and # ACT 1 -> #ACT 1
      expect(report.notesTrimmed).toBe(1); // [[ quietly ]] -> [[quietly]]

      // Check expected formatting output
      const expectedLines = [
        "Title: THE RETURN",
        "Author: Writer",
        "",
        ".INT. LIVING ROOM - NIGHT",
        "",
        "#ACT 1",
        "",
        "JOHN",
        "(whispering)",
        "Are you awake?",
        "",
        "SARAH",
        "Yes [[quietly]].",
      ].join("\n");

      expect(report.formattedText).toBe(expectedLines);
    });

    it("dispatches formatted text directly into a CodeMirror EditorView correctly", () => {
      const initialText = "SARAH\n\nHello\n\n\n\nJOHN\n\nHi";
      const state = EditorState.create({ doc: initialText });
      const view = new EditorView({ state });

      const fullText = view.state.doc.toString();
      const report = fixFormatting(fullText);
      expect(report.formattedText).not.toBe(fullText);

      view.dispatch({
        changes: { from: 0, to: fullText.length, insert: report.formattedText },
      });

      expect(view.state.doc.toString()).toBe("SARAH\nHello\n\nJOHN\nHi");
      view.destroy();
    });
  });

  describe("Character Autocomplete alternation verification", () => {
    const testExtensions = [lineTypesField, cachedCharactersField, cachedLocationsField];

    function createEditorState(text: string, cursorLine: number, cursorCol: number) {
      const doc = EditorState.create({ doc: text }).doc;
      const line = doc.line(cursorLine);
      return EditorState.create({
        doc: text,
        selection: { anchor: line.from + cursorCol, head: line.from + cursorCol },
        extensions: testExtensions,
      });
    }

    it("verifies alternating speaker suggestion when typing @ in an active conversation", () => {
      const dialogueScript = [
        "INT. COFFEE SHOP - DAY",
        "",
        "ALICE",
        "Did you order the latte?",
        "",
        "BOB",
        "Yes, extra hot.",
        "",
        "@",
      ].join("\n");

      // Line 9 has "@"
      const state = createEditorState(dialogueScript, 9, 1);
      const suggestion = computeSuggestion(state);

      expect(suggestion).not.toBeNull();
      expect(suggestion?.type).toBe("character");
      // ALICE spoke before BOB, so ALICE is the alternating speaker
      expect(suggestion?.acceptText).toBe("ALICE");
      expect(suggestion?.ghostText).toBe("ALICE");
    });

    it("verifies acceptance of alternating speaker replaces @ALICE properly in CodeMirror", () => {
      const dialogueScript = [
        "INT. COFFEE SHOP - DAY",
        "",
        "ALICE",
        "Coffee?",
        "",
        "BOB",
        "Tea.",
        "",
        "@",
      ].join("\n");

      const state = createEditorState(dialogueScript, 9, 1);
      const view = new EditorView({ state });
      const suggestion = computeSuggestion(view.state);
      expect(suggestion).not.toBeNull();

      const accepted = acceptSuggestion(view, suggestion!);
      expect(accepted).toBe(true);

      // The line should now have @ALICE
      const line9 = view.state.doc.line(9).text;
      expect(line9).toBe("@ALICE");
      view.destroy();
    });

    it("verifies multi-party conversation recency prioritization", () => {
      const partyScript = [
        "INT. PARTY - NIGHT",
        "",
        "CHARLIE",
        "First to speak.",
        "",
        "ALICE",
        "Second to speak.",
        "",
        "BOB",
        "Third to speak.",
        "",
        "C",
      ].join("\n");

      // Line 12 has "C"
      const state = createEditorState(partyScript, 12, 1);
      const suggestion = computeSuggestion(state);

      expect(suggestion).not.toBeNull();
      expect(suggestion?.type).toBe("character");
      expect(suggestion?.acceptText).toBe("CHARLIE");
      expect(suggestion?.ghostText).toBe("HARLIE");
    });
  });
});
