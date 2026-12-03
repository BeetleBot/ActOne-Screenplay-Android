import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addScriptToProject, newProject, openProject, projectBytes, updateProjectText } from "./project";
import { manageDocument } from "./projectDocuments";
import { handleMockActoneInvoke } from "../test/mockNativeActone";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (cmd: string, args: Record<string, unknown>) => handleMockActoneInvoke(cmd, args),
}));

beforeEach(() => {
  (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
});

afterEach(() => {
  delete (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

async function fixture() {
  let project = updateProjectText(newProject("Film"), "INT. HOUSE - DAY", 5);
  project = addScriptToProject(project, "Second");
  project.bundle.settings.notepad = { "files/Screenplay.fountain": "First notes", "files/Second.fountain": "Second notes" };
  project.bundle.settings.custom = { "files/Screenplay.fountain": { keep: true } };
  return openProject(await projectBytes(project), "Film.actone");
}

describe("project document management", () => {
  it("renames files and metadata without leaving an old archive entry", async () => {
    const project = await fixture();
    const next = manageDocument(project, { type: "rename", index: 0, name: "New/Name" });
    const loaded = await openProject(await projectBytes(next), "Film.actone");
    expect(loaded.bundle.scripts[0].fileName).toBe("files/New_Name.fountain");
    expect(loaded.bundle.scripts[0].content).toBe("INT. HOUSE - DAY");
    expect(loaded.bundle.settings.notepad).toEqual({ "files/New_Name.fountain": "First notes", "files/Second.fountain": "Second notes" });
    expect(loaded.entries["files/Screenplay.fountain"]).toBeUndefined();
    expect(project.bundle.settings.notepad["files/Screenplay.fountain"]).toBe("First notes");
  });
  it("copies source content and metadata, keeps the active document, and rejects collisions", async () => {
    const project = await fixture();
    project.activeScript = 1;
    const next = manageDocument(project, { type: "duplicate", index: 0, name: "Copy" });
    expect(next.activeScript).toBe(2);
    expect(next.bundle.scripts[1].content).toBe("INT. HOUSE - DAY");
    expect(next.bundle.settings.custom["files/Copy.fountain"]).toEqual({ keep: true });
    expect(() => manageDocument(next, { type: "rename", index: 1, name: "screenplay" })).toThrow(/already exists/);
    expect(() => manageDocument(next, { type: "duplicate", index: 0, name: "Copy" })).toThrow(/already exists/);
  });
  it("reorders while preserving the active document and cursor", async () => {
    const project = await fixture(); project.cursor = 7;
    const next = manageDocument(project, { type: "move", index: 0, to: 1 });
    expect(next.activeScript).toBe(1);
    expect(next.cursor).toBe(7);
    expect((await openProject(await projectBytes(next), "Film.actone")).bundle.scripts.map((s) => s.name)).toEqual(["Second", "Screenplay"]);
  });
  it("removes metadata and file bytes, and persists deleting the final document", async () => {
    const project = await fixture();
    const next = manageDocument(project, { type: "delete", index: 0 });
    const loaded = await openProject(await projectBytes(next), "Film.actone");
    expect(loaded.bundle.settings.custom).toEqual({});
    expect(loaded.bundle.settings.notepad).toEqual({ "files/Second.fountain": "Second notes" });
    expect(loaded.entries["files/Screenplay.fountain"]).toBeUndefined();
    const empty = manageDocument(loaded, { type: "delete", index: 0 });
    expect((await openProject(await projectBytes(empty), "Film.actone")).bundle.scripts).toEqual([]);
  });
  it("normalizes legacy shared notes when duplicating and deleting", () => {
    const project = newProject(); project.bundle.settings.notepad = "Shared";
    const next = manageDocument(project, { type: "duplicate", index: 0, name: "Copy" });
    const deleted = manageDocument(next, { type: "delete", index: 0 });
    expect(deleted.bundle.settings.notepad).toEqual({ "files/Copy.fountain": "Shared" });
  });
  it("preserves prose when the last editable screenplay is deleted", async () => {
    const project = addScriptToProject(newProject(), "Notes", "markdown");
    project.activeScript = 0;
    const next = manageDocument(project, { type: "delete", index: 0 });
    expect((await openProject(await projectBytes(next), "Film.actone")).bundle.scripts[0].type).toBe("markdown");
  });
});
