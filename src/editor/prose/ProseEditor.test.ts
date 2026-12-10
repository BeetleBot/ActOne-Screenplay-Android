import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { undo, history } from "@codemirror/commands";
import { proseExtensions, formatProse, proseSoftwareEnter, setProseImages } from "./ProseEditor";
import { parseProseHeadings } from "../../components/navigator/navigatorModel";

function editor(doc: string, head = 0) {
  let state = EditorState.create({ doc, selection: { anchor: head }, extensions: [history(), proseExtensions(true)] });
  const view = { get state() { return state; }, dispatch(spec: Parameters<EditorState["update"]>[0]) { state = state.update(spec).state; }, focus() {}, composing: false } as unknown as EditorView;
  // Commands use dispatch as a standalone callback.
  return view;
}

describe("mobile prose engine", () => {
  it("parses headings, lists and GFM tables with desktop Markdown extensions", () => {
    const view = editor("# Treatment\n\n- Beat\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\nEnd.");
    const tree = syntaxTree(view.state).toString();
    expect(tree).toContain("ATXHeading1"); expect(tree).toContain("BulletList"); expect(tree).toContain("Table");
    expect(view.state.field).toBeDefined();
  });
  it("formats prose with undo and no Fountain state fields", () => {
    const view = editor("Hello");
    view.dispatch({ selection: { anchor: 0, head: 5 } });
    formatProse(view, "**"); expect(view.state.doc.toString()).toBe("**Hello**");
    undo(view); expect(view.state.doc.toString()).toBe("Hello");
    formatProse(view, "## "); expect(view.state.doc.toString()).toBe("## Hello");
  });
  it("inserts a table and moves between cells from touch controls", () => {
    const view = editor("");
    formatProse(view, "table"); expect(syntaxTree(view.state).toString()).toContain("Table");
    const before = view.state.selection.main.head;
    formatProse(view, "nextCell"); expect(view.state.selection.main.head).toBeGreaterThan(before);
    expect(view.state.doc.toString()).toContain("Column 2");
  });
  it("continues Markdown lists through Android beforeinput while respecting composition", () => {
    const view = editor("- First", 7);
    const event = new InputEvent("beforeinput", { inputType: "insertParagraph", cancelable: true });
    expect(proseSoftwareEnter(view, event)).toBe(true);
    expect(view.state.doc.toString()).toBe("- First\n- ");
    expect(proseSoftwareEnter(view, new InputEvent("beforeinput", { inputType: "insertParagraph", isComposing: true }))).toBe(false);
  });
  it("builds heading navigation without treating code fences as headings", () => {
    const headings = parseProseHeadings("# Intro\n\n```md\n# Code\n```\n\nChapter\n-------");
    expect(headings.map((item) => item.line.text)).toEqual(["# Intro", "## Chapter"]);
  });
});

it("adds table rows and columns without dropping existing cell content", () => {
  const view = editor("| One | Two |\n| --- | --- |\n| Alpha | Beta |", 3);
  formatProse(view, "addColumn");
  expect(view.state.doc.toString()).toContain("| Alpha | Beta |  |");
  formatProse(view, "addRow");
  expect(view.state.doc.toString().split("\n")).toHaveLength(4);
  expect(view.state.doc.toString()).toContain("Alpha");
});

it("renders interactive tables and edits cells inline without dropping source", () => {
  const parent = document.createElement("div"); document.body.appendChild(parent);
  const source = "Intro\n\n| One | Two |\n| --- | --- |\n| Alpha | Beta |\n\nEnd.";
  const view = new EditorView({ parent, state: EditorState.create({ doc: source, extensions: proseExtensions(true) }) });
  try {
    const preview = parent.querySelector<HTMLElement>(".cm-prose-table td .cm-prose-table-cell-preview")!;
    expect(preview.textContent).toBe("Alpha");
    preview.click();
    const input = parent.querySelector<HTMLTextAreaElement>(".cm-prose-table td textarea")!;
    expect(input.value).toBe("Alpha");
    expect(view.state.doc.toString()).toBe(source);
  } finally { view.destroy(); parent.remove(); }
});

it("renders prose images from the proseImages registry", () => {
  const parent = document.createElement("div"); document.body.appendChild(parent);
  const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const view = new EditorView({
    parent,
    state: EditorState.create({ doc: "Intro\n\n![Test](image1)\n\nEnd.", extensions: proseExtensions(true) }),
  });
  try {
    view.dispatch({ effects: setProseImages.of({ image1: dataUrl }) });
    const img = parent.querySelector<HTMLImageElement>(".cm-prose-image img");
    expect(img?.src).toBe(dataUrl);
  } finally { view.destroy(); parent.remove(); }
});
