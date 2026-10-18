import { describe, expect, it } from "vitest";
import { inlineStyleSpans } from "./inlineStyles";
import { EditorState } from "@codemirror/state";
import { computeFountainDecorations, lineTypesField } from "./fountainSyntax";

describe("inline screenplay styles", () => {
  it.each([
    ["**bold**", "bold", "cm-fountain-bold"],
    ["*italic*", "italic", "cm-fountain-italic"],
    ["_underlined_", "underlined", "cm-fountain-underline"],
    ["==highlighted==", "highlighted", "cm-fountain-highlight"],
    ["***both***", "both", "cm-fountain-bold cm-fountain-italic"],
  ])("styles %s without modifying source offsets", (source, content, className) => {
    const [span] = inlineStyleSpans(source);
    expect(source.slice(span.from, span.to)).toBe(content);
    expect(span.className).toBe(className);
  });

  it("composes nested and overlapping styles", () => {
    const source = "An **_important_ ==message==**.";
    const state = EditorState.create({ doc: source, extensions: [lineTypesField] });
    const classes: string[] = [];
    computeFountainDecorations(state, state.field(lineTypesField), false)
      .between(0, source.length, (_from, _to, decoration) => {
        classes.push(decoration.spec.class ?? "");
      });
    expect(classes).toContain("cm-fountain-bold");
    expect(classes).toContain("cm-fountain-underline");
    expect(classes).toContain("cm-fountain-highlight");
  });

  it("leaves escaped, incomplete and whitespace-only markers literal", () => {
    expect(inlineStyleSpans("\\*literal* **unfinished == spaced == _ _ ===")).toEqual([]);
  });
});
