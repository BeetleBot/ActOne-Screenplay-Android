import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseScreenplay } from "../parser";
import { computeFountainDecorations, lineTypesField } from "./fountainSyntax";

const editorCss = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

function decoratedTags(source: string) {
  const state = EditorState.create({ doc: source, extensions: [lineTypesField] });
  const tags: { text: string; className: string; style?: string }[] = [];
  computeFountainDecorations(state, state.field(lineTypesField), false).between(
    0,
    source.length,
    (from, to, decoration) => {
      const spec = decoration.spec as {
        class?: string;
        attributes?: { style?: string };
      };
      if (spec.class?.startsWith("cm-fountain-marker") ||
          spec.class?.startsWith("cm-fountain-note-tag")) {
        tags.push({
          text: source.slice(from, to),
          className: spec.class,
          style: spec.attributes?.style,
        });
      }
    },
  );
  return tags;
}

describe("desktop Fountain production tags", () => {
  it("colors markers and scene tags while retaining storyline decorations", () => {
    const source = "INT. HOUSE - DAY [[color blue]] [[storyline A, B]]\n\n[[marker red: Door cue]]";
    const tags = decoratedTags(source);

    expect(tags).toContainEqual({
      text: "[[color blue]]",
      className: "cm-fountain-note-tag",
      style: "color: var(--scene-color-blue)",
    });
    expect(tags).toContainEqual({
      text: "[[storyline A, B]]",
      className: "cm-fountain-note-tag",
      style: undefined,
    });
    expect(tags).toContainEqual({
      text: "[[marker red: Door cue]]",
      className: "cm-fountain-marker",
      style: "color: var(--scene-color-red)",
    });

    const parsed = parseScreenplay(source);
    const scene = parsed.lines.find((line) => line.storylines?.length);
    const marker = parsed.lines.find((line) => line.marker);
    expect(scene?.color).toBe("blue");
    expect(scene?.storylines).toEqual(["A", "B"]);
    expect(marker?.marker).toEqual({ color: "red", description: "Door cue" });
  });

  it("uses desktop scene colors for every named marker and scene color", () => {
    const desktopColors: Record<string, string> = {
      blue: "#2196f3", brown: "#795548", cyan: "#00bcd4",
      green: "#4caf50", magenta: "#e91e63", orange: "#ff9800",
      pink: "#e91e63", purple: "#9c27b0", red: "#f44336",
      yellow: "#ffeb3b",
    };

    for (const [name, value] of Object.entries(desktopColors)) {
      expect(editorCss).toContain(`--scene-color-${name}: ${value};`);
      expect(decoratedTags(`[[marker ${name}: note]]`)[0]?.style)
        .toBe(`color: var(--scene-color-${name})`);
      expect(decoratedTags(`INT. ROOM - DAY [[color ${name}]]`)[0]?.style)
        .toBe(`color: var(--scene-color-${name})`);
    }
  });

  it("supports hex scene colors and the desktop default marker color", () => {
    expect(decoratedTags("INT. ROOM - DAY [[color #12ab34]]")[0]?.style)
      .toBe("color: #12ab34");
    expect(decoratedTags("[[marker: Beat]]")[0]?.style)
      .toBe("color: var(--scene-color-orange)");
  });
});
