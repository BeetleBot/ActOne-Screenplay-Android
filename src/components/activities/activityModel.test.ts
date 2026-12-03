import { EditorState, Transaction, type TransactionSpec } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { history, redo, undo } from "@codemirror/commands";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { addScriptToProject, newProject, openProject, projectBytes, updateProjectText } from "../../document/project";
import { unpackActoneBundle } from "../../../../ActOne-Screenplay/src/utils/actone";
import { collectMarkers, deleteParkedItem, filterMarkers, parkSelection, parkingField, parkingHistory, readNotepad, readParking, readTasks, restoreParkedItem, updateActivityData } from "./activityModel";
import { handleMockActoneInvoke } from "../../test/mockNativeActone";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (cmd: string, args: Record<string, unknown>) => handleMockActoneInvoke(cmd, args),
}));

beforeEach(() => {
  (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
});

afterEach(() => {
  delete (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

function editorAt(doc: string, from: number, to: number) {
  let state = EditorState.create({ doc, selection: { anchor: from, head: to }, extensions: [history(), parkingHistory([])] });
  const view = {
    get state() { return state; },
    composing: false,
    dispatch: (spec: Transaction | TransactionSpec) => { state = spec instanceof Transaction ? spec.state : state.update(spec).state; },
  };
  return view as unknown as EditorView;
}

describe("desktop-compatible activity data", () => {
  it.each([1, 2])("saves notes, parking and tasks in a %i-script bundle readable by desktop and mobile", async (count) => {
    let project = updateProjectText(newProject("Film"), "INT. HOUSE - DAY\n\n[[marker blue: Beat]]", 0);
    if (count === 2) project = { ...addScriptToProject(project, "Second"), activeScript: 0 };
    project = updateActivityData(project, "notepad", "Draft notes\nதமிழ்");
    project = updateActivityData(project, "parking", [{ id: "parked-a", text: "  Exact text\n", createdAt: 123 }]);
    const tasks = [{ id: "desktop-task", text: "Rewrite தமிழ்", completed: false, createdAt: 123 },
      { id: "done", text: "Check beats", completed: true, createdAt: 124, completedAt: 125 }];
    project = updateActivityData(project, "todos", tasks);
    const bytes = await projectBytes(project);
    const entries = unzipSync(bytes.slice(4));
    const fileName = project.bundle.scripts[0].fileName;
    expect(JSON.parse(strFromU8(entries["notepad.json"]))[fileName]).toBe("Draft notes\nதமிழ்");
    expect(JSON.parse(strFromU8(entries["parking.json"]))[fileName][0].text).toBe("  Exact text\n");
    expect(JSON.parse(strFromU8(entries["todos.json"]))[fileName]).toEqual(tasks);
    expect(unpackActoneBundle(bytes).settings.todos[fileName]).toEqual(tasks);
    expect(unpackActoneBundle(bytes).settings.notepad[fileName]).toBe("Draft notes\nதமிழ்");
    expect(unpackActoneBundle(bytes).settings.parking[fileName][0].id).toBe("parked-a");
    const reopened = await openProject(bytes, "Film.actone");
    expect(readNotepad(reopened)).toBe("Draft notes\nதமிழ்");
    expect(readParking(reopened)[0].text).toBe("  Exact text\n");
    expect(readTasks(reopened)).toEqual(tasks);
    if (count === 2) expect(readTasks({ ...reopened, activeScript: 1 })).toEqual([]);
    expect(reopened.bundle.scripts[0].content).toContain("[[marker blue: Beat]]");
  });

  it("keeps legacy tasks for other scripts when editing the active script", () => {
    let project = addScriptToProject(newProject(), "Second");
    const original = [{ id: "old", text: "Desktop task", completed: true, createdAt: 1, completedAt: 2 }];
    project.bundle.settings.todos = original;
    expect(readTasks(project)).toEqual(original);
    project = updateActivityData(project, "todos", []);
    expect(readTasks(project)).toEqual([]);
    expect(readTasks({ ...project, activeScript: 0 })).toEqual(original);
  });

  it("keeps each script's notes and parking separate without losing legacy shared values", () => {
    let project = addScriptToProject(newProject(), "Second");
    project.bundle.settings = { notepad: "Legacy note", parking: [{ id: "old", text: "Legacy text", createdAt: 1 }], custom: true };
    project = updateActivityData(project, "notepad", "Second note");
    project = updateActivityData(project, "parking", []);
    expect(readNotepad(project)).toBe("Second note");
    expect(readParking(project)).toEqual([]);
    project = { ...project, activeScript: 0 };
    expect(readNotepad(project)).toBe("Legacy note");
    expect(readParking(project)[0].text).toBe("Legacy text");
    expect(project.bundle.settings.custom).toBe(true);
  });
});

describe("parking text and undo", () => {
  it("moves exact selected text and restores both the draft and parking in one undo step", () => {
    const doc = "INT. ROOM - DAY\n\n  ==மாயா==\nLine two.\n\nEnd.";
    const from = doc.indexOf("  ==");
    const to = doc.indexOf("\n\nEnd.");
    const view = editorAt(doc, from, to);
    const selection = view.state.selection;
    expect(parkSelection(view)).toBe(true);
    expect(view.state.doc.toString()).toBe(doc.slice(0, from) + doc.slice(to));
    expect(view.state.field(parkingField)[0].text).toBe(doc.slice(from, to));
    expect(undo(view)).toBe(true);
    expect(view.state.doc.toString()).toBe(doc);
    expect(view.state.field(parkingField)).toEqual([]);
    expect(view.state.selection.eq(selection)).toBe(true);
    expect(redo(view)).toBe(true);
    expect(view.state.field(parkingField)).toHaveLength(1);
  });

  it("inserts parked text without replacing a selection, and undo restores the item", () => {
    const view = editorAt("Start\nSelected text\nEnd", 6, 19);
    parkSelection(view);
    const before = view.state.doc.toString();
    const item = view.state.field(parkingField)[0];
    view.dispatch({ selection: { anchor: 0, head: 3 } });
    expect(restoreParkedItem(view, item.id)).toBe(true);
    expect(view.state.doc.toString()).toBe(`${item.text}\n${before}`);
    expect(view.state.field(parkingField)).toEqual([]);
    expect(undo(view)).toBe(true);
    expect(view.state.doc.toString()).toBe(before);
    expect(view.state.field(parkingField)[0]).toEqual(item);
  });

  it("can undo deletion without changing the screenplay", () => {
    const view = editorAt("Keep this text", 0, 4);
    parkSelection(view);
    const item = view.state.field(parkingField)[0];
    const before = view.state.doc.toString();
    expect(deleteParkedItem(view, item.id)).toBe(true);
    expect(view.state.field(parkingField)).toEqual([]);
    expect(undo(view)).toBe(true);
    expect(view.state.field(parkingField)[0]).toEqual(item);
    expect(view.state.doc.toString()).toBe(before);
  });

  it("ignores empty or whitespace selections and refuses to interrupt composition", () => {
    const empty = editorAt("    ", 0, 4);
    expect(parkSelection(empty)).toBe(false);
    const composing = editorAt("Hello", 0, 5);
    Object.defineProperty(composing, "composing", { value: true });
    expect(parkSelection(composing)).toBe(false);
    expect(composing.state.doc.toString()).toBe("Hello");
  });
});

describe("marker list", () => {
  const source = "Title: Film\n\n[[marker: Opening]]\n\n# Act One\n\nINT. HOUSE - DAY #2A# [[storyline A, B]]\n\n[[marker blue: Door cue]]\n\n## Sequence\n\n[[marker #aabbcc: Another beat]]";
  it("retains default colors, line positions, scene numbers, storylines and nearest section context", () => {
    const markers = collectMarkers(source);
    expect(markers.map((marker) => [marker.description, marker.color, marker.context])).toEqual([
      ["Opening", "orange", "Introduction"], ["Door cue", "blue", "INT. HOUSE - DAY"], ["Another beat", "#aabbcc", "Sequence"],
    ]);
    expect(markers[1].sceneNumber).toBe("2A");
    expect(markers[1].storylines).toEqual(["A", "B"]);
    expect(source.split("\n")[markers[1].index]).toBe("[[marker blue: Door cue]]");
    expect(markers[2].sceneNumber).toBeUndefined();
    expect(markers[2].storylines).toEqual([]);
  });
  it("combines search with color filtering", () => {
    const markers = collectMarkers(source);
    expect(filterMarkers(markers, "house", "blue")).toHaveLength(1);
    expect(filterMarkers(markers, "2A", null)[0].description).toBe("Door cue");
    expect(filterMarkers(markers, "opening", "blue")).toEqual([]);
  });
});
