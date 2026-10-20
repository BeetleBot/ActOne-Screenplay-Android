import { describe, expect, it } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import { history, undo } from "@codemirror/commands";
import { parseScreenplay, LineType } from "../../parser";
import {
  buildNavigatorRows,
  defaultNavigatorOptions,
  getSceneColor,
  getSceneTitle,
  moveOutlineBlock,
  outlineMoveMapping,
  outlineStats,
  parseProseHeadings,
  reconcileOutline,
  type NavigatorOptions,
  type OutlineDropTarget,
} from "./navigatorModel";

const text = "# Act One\n= Act summary\n\nINT. HOUSE - DAY #2A# [[color red]] [[storyline A, B]]\n= A hidden clue\n\nMAYA\nHello.\n\n## Sequence\n\nEXT. ROAD - NIGHT [[color #00ff00]] [[storyline B]]\n= Escape\n\n# Act Two\n\nINT. OFFICE - DAY [[color blue]] [[storyline C]]";
const items = reconcileOutline([], parseScreenplay(text).lines);
const rows = (patch: Partial<NavigatorOptions> = {}, collapsed: Record<string, boolean> = {}) => buildNavigatorRows(items, { ...defaultNavigatorOptions, ...patch }, collapsed);
const titles = (patch: Partial<NavigatorOptions> = {}, collapsed: Record<string, boolean> = {}) => rows(patch, collapsed).map(({ item }) => getSceneTitle(item.line));

const moveScriptText =
  "Title: Test\n\n# Act A\n= Act summary\n\nINT. A - DAY #1# [[color red]]\n= Scene summary\n\nALICE\nHello.\n\n## Sequence A\n\nINT. B - DAY\n\nAction B.\n\n# Act B\n\nINT. C - DAY\n\nAction C.";
const index = (name: string) => moveScriptText.split("\n").findIndex((line) => line.includes(name));

function move(source: string, target: OutlineDropTarget) {
  const state = EditorState.create({
    doc: moveScriptText,
    selection: { anchor: moveScriptText.indexOf("Hello.") + 2 },
    extensions: [history()],
  });
  const spec = moveOutlineBlock(state, index(source), target);
  expect(spec).not.toBeNull();
  return { before: state, transaction: state.update(spec!) };
}

function owner(script: string, scene: string) {
  let parent = "root";
  for (const line of parseScreenplay(script).lines) {
    if (line.type === LineType.section) parent = line.text;
    if (line.type === LineType.heading && line.text.includes(scene)) return parent;
  }
}

describe("mobile navigator model", () => {
  it("preserves the desktop hierarchy, scene numbers, synopsis ownership and storyline counts", () => {
    const outline = rows({ synopses: true });
    expect(outline.map((node) => node.depth)).toEqual([0, 1, 1, 2, 0, 1]);
    expect(outline[0].synopses[0].line.text).toBe("= Act summary");
    expect(outline[1].synopses[0].line.text).toBe("= A hidden clue");
    expect(outline[1].item.line.sceneNumber).toBe("2A");
    expect(outlineStats(items)).toEqual({
      scenes: 3, sections: 3,
      colors: { red: 1, "#00ff00": 1, blue: 1 }, storylines: { A: 1, B: 2, C: 1 },
    });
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

describe("outline block moves", () => {
  it("preserves reversed selections and multiple cursor ranges with the moved source text", () => {
    const hello = moveScriptText.indexOf("Hello.");
    const action = moveScriptText.indexOf("Action C.");
    const state = EditorState.create({
      doc: moveScriptText,
      selection: EditorSelection.create([
        EditorSelection.range(hello + 5, hello + 1),
        EditorSelection.cursor(action + 3),
      ], 0),
      extensions: [EditorState.allowMultipleSelections.of(true), history()],
    });
    const spec = moveOutlineBlock(state, index("INT. A"), { line: index("# Act B"), placement: "inside" })!;
    const after = state.update(spec).state;
    const selection = after.selection.main;
    expect(selection.anchor).toBeGreaterThan(selection.head);
    expect(after.doc.sliceString(selection.from, selection.to)).toBe("ello");
    expect(after.doc.lineAt(after.selection.ranges.find((range) => range.empty)!.head).text).toBe("Action C.");
  });

  it("moves a scene into a subsection with its synopsis, dialogue and metadata", () => {
    const { transaction } = move("INT. A", { line: index("Sequence A"), placement: "inside" });
    const script = transaction.newDoc.toString();
    expect(owner(script, "INT. A")).toBe("## Sequence A");
    expect(script).toContain("INT. A - DAY #1# [[color red]]\n= Scene summary\n\nALICE\nHello.");
    expect(script.match(/# Act B/g)).toHaveLength(1);
    expect(transaction.state.doc.lineAt(transaction.state.selection.main.head).text).toBe("Hello.");
    const mapping = transaction.annotation(outlineMoveMapping)!;
    expect(transaction.state.doc.line(mapping.get(index("INT. A"))! + 1).text).toContain("INT. A");
  });

  it("moves a scene out of a subsection into its parent section", () => {
    const { transaction } = move("INT. B", { line: index("# Act A"), placement: "inside" });
    expect(owner(transaction.newDoc.toString(), "INT. B")).toBe("# Act A");
  });

  it("moves a scene outside all sections before the first section", () => {
    const { transaction } = move("INT. B", { line: null, placement: "root" });
    expect(owner(transaction.newDoc.toString(), "INT. B")).toBe("root");
    expect(transaction.newDoc.toString()).toMatch(/^Title: Test\n\nINT. B/);
  });

  it("moves a collapsed subsection and all its scenes to another section", () => {
    const { transaction } = move("Sequence A", { line: index("# Act B"), placement: "inside" });
    const script = transaction.newDoc.toString();
    expect(script.indexOf("# Act B")).toBeLessThan(script.indexOf("## Sequence A"));
    expect(owner(script, "INT. B")).toBe("## Sequence A");
    expect(owner(script, "INT. C")).toBe("# Act B");
  });

  it("promotes a subsection to a root section with its contents", () => {
    const { transaction } = move("Sequence A", { line: null, placement: "root" });
    expect(transaction.newDoc.toString()).toContain("\n# Sequence A\n");
    expect(owner(transaction.newDoc.toString(), "INT. B")).toBe("# Sequence A");
  });

  it("supports deeper nesting and rejects self/descendant drops", () => {
    const { transaction } = move("# Act B", { line: index("Sequence A"), placement: "inside" });
    expect(owner(transaction.newDoc.toString(), "INT. C")).toBe("### Act B");
    const state = EditorState.create({ doc: moveScriptText });
    expect(moveOutlineBlock(state, index("# Act A"), { line: index("Sequence A"), placement: "inside" })).toBeNull();
    expect(moveOutlineBlock(state, index("Sequence A"), { line: index("Sequence A"), placement: "inside" })).toBeNull();
  });

  it("undo restores the complete script and original selection in one step", () => {
    const { before, transaction } = move("Sequence A", { line: index("# Act B"), placement: "inside" });
    let after = transaction.state;
    expect(
      undo({
        state: after,
        dispatch: (tr) => {
          after = tr.state;
        },
      }),
    ).toBe(true);
    expect(after.doc.toString()).toBe(moveScriptText);
    expect(after.selection.eq(before.selection)).toBe(true);
  });

  it("does not attach a following section header to a moved scene", () => {
    const { transaction } = move("INT. B", { line: index("INT. C"), placement: "after" });
    expect(owner(transaction.newDoc.toString(), "INT. B")).toBe("# Act B");
    expect(owner(transaction.newDoc.toString(), "INT. A")).toBe("# Act A");
    expect(
      parseScreenplay(transaction.newDoc.toString()).lines.filter((line) => line.type === LineType.heading),
    ).toHaveLength(3);
  });

  it("always leaves exactly one blank line before and after moved scenes", () => {
    const { transaction } = move("INT. A", { line: index("INT. C"), placement: "after" });
    const script = transaction.newDoc.toString();
    expect(script).toContain("\n\nINT. A - DAY #1# [[color red]]\n= Scene summary\n\nALICE\nHello.");
    expect(script).not.toContain("\n\n\nINT. A");
  });
});

