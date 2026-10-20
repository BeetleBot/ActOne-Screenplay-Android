import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { lineTypesField } from "./fountainSyntax";
import { getSceneBlockAtLine } from "./sceneBlock";

describe("copying original Fountain scenes", () => {
  it("includes the synopsis, metadata and dialogue, stopping before a following section", () => {
    const state = EditorState.create({ doc: "# Act\n\nINT. A - DAY #2A# [[color red]]\n= Summary\n\nMAYA\n**Hello.**\n\n## Sequence\n\nEXT. B - NIGHT",
      extensions: [lineTypesField] });
    expect(getSceneBlockAtLine(state, 7)?.text).toBe("INT. A - DAY #2A# [[color red]]\n= Summary\n\nMAYA\n**Hello.**\n\n");
    expect(getSceneBlockAtLine(state, 1)).toBeNull();
  });
});
