import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { parseScreenplay, LineType } from "../../parser";
import { moveOutlineBlock, outlineMoveMapping } from "../../editor/moveOutlineBlock";
import { reconcileOutline } from "./reconcileOutline";
import { buildNavigatorRows, defaultNavigatorOptions, getSceneColor, getSceneTitle, outlineStats, parseProseHeadings, type NavigatorOptions } from "./navigatorModel";

const text = "# Act One\n= Act summary\n\nINT. HOUSE - DAY #2A# [[color red]] [[storyline A, B]]\n= A hidden clue\n\nMAYA\nHello.\n\n## Sequence\n\nEXT. ROAD - NIGHT [[color #00ff00]] [[storyline B]]\n= Escape\n\n# Act Two\n\nINT. OFFICE - DAY [[color blue]] [[storyline C]]";
const items = reconcileOutline([], parseScreenplay(text).lines);
const rows = (patch: Partial<NavigatorOptions> = {}, collapsed: Record<string, boolean> = {}) => buildNavigatorRows(items, { ...defaultNavigatorOptions, ...patch }, collapsed);
const titles = (patch: Partial<NavigatorOptions> = {}, collapsed: Record<string, boolean> = {}) => rows(patch, collapsed).map(({ item }) => getSceneTitle(item.line));

describe("mobile navigator model", () => {
  it("preserves the desktop hierarchy, scene numbers, synopsis ownership and storyline counts", () => {
    const outline = rows({ synopses: true });
    expect(outline.map((node) => node.depth)).toEqual([0, 1, 1, 2, 0, 1]);
    expect(outline[0].synopses[0].line.text).toBe("= Act summary");
    expect(outline[1].synopses[0].line.text).toBe("= A hidden clue");
    expect(outline[1].item.line.sceneNumber).toBe("2A");
    expect(outlineStats(items)).toEqual({ scenes: 3, sections: 3,
      colors: { red: 1, "#00ff00": 1, blue: 1 }, storylines: { A: 1, B: 2, C: 1 } });
  });

  it("collapses a section's full subtree and allows sections to be hidden independently", () => {
    const key = items[0].key!;
    expect(titles({}, { [key]: true })).toEqual(["Act One", "Act Two", "INT. OFFICE - DAY"]);
    expect(titles({ sections: false }, { [key]: true })).toEqual(["INT. HOUSE - DAY", "EXT. ROAD - NIGHT", "INT. OFFICE - DAY"]);
    expect(rows({ sections: false }).every((node) => node.depth === 0)).toBe(true);
  });

  it("combines color and storyline filters and gives a synopsis its scene's metadata", () => {
    const filtered = rows({ color: "red", storyline: "B", synopses: true });
    expect(filtered.filter((node) => node.item.line.type === LineType.heading).map((node) => getSceneTitle(node.item.line))).toEqual(["INT. HOUSE - DAY"]);
    expect(filtered.find((node) => node.item.line.type === LineType.heading)?.synopses[0].line.text).toBe("= A hidden clue");
    expect(titles({ color: "blue", storyline: "B" })).not.toContain("INT. OFFICE - DAY");
    expect(titles({ color: "#00ff00" })).toContain("EXT. ROAD - NIGHT");
  });

  it("searches without mutating source items or collapse preferences", () => {
    const collapsed = { [items[0].key!]: false };
    const before = JSON.stringify(items);
    expect(titles({ query: " RoAd " }, collapsed)).toEqual(["EXT. ROAD - NIGHT"]);
    expect(titles({ scenes: false })).toEqual(["Act One", "Sequence", "Act Two"]);
    expect(JSON.stringify(items)).toBe(before);
    expect(collapsed).toEqual({ [items[0].key!]: false });
  });

  it("cleans heading markup and supports every parsed color, including hex values", () => {
    expect(getSceneTitle({ text: ".**INT. HOUSE** - DAY #2A# [[color red]]" })).toBe("INT. HOUSE - DAY");
    expect(getSceneColor("cyan")).toBe("var(--scene-color-cyan)");
    expect(getSceneColor("#abcdef")).toBe("#abcdef");
    expect(getSceneColor("none")).toBeUndefined();
  });

  it("keeps identities and collapsed subsections when they are moved", () => {
    const section = items.find((item) => item.line.text === "## Sequence")!;
    const target = items.find((item) => item.line.text === "# Act Two")!;
    const state = EditorState.create({ doc: text });
    const transaction = state.update(moveOutlineBlock(state, section.index, { line: target.index, placement: "inside" })!);
    const mapping = transaction.annotation(outlineMoveMapping)!;
    const next = reconcileOutline(items, parseScreenplay(transaction.newDoc.toString()).lines, (index) => mapping.get(index) ?? index);
    expect(next.find((item) => item.line.text === "## Sequence")?.key).toBe(section.key);
    expect(buildNavigatorRows(next, defaultNavigatorOptions, { [section.key!]: true }).some((node) => node.item.line.text.includes("EXT. ROAD"))).toBe(false);
  });

  it("supports Markdown heading navigation with original source lines and levels", () => {
    const headings = parseProseHeadings("# Chapter\nBody\n### Detail\n###### Note");
    expect(headings.map((item) => [item.index, item.line.sectionDepth])).toEqual([[0, 1], [2, 3], [3, 6]]);
    expect(parseProseHeadings("Ordinary text")).toEqual([]);
  });
});
