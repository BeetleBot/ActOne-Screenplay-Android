import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";
import { addScriptToProject, newProject, openProject, projectBytes, updateProjectText } from "./project";
import { unpackActoneBundle } from "../../../ActOne-Screenplay/src/utils/actone";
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

describe("desktop-compatible project files", () => {
  it("creates genuine ACT1 bundles readable by the desktop implementation", async () => {
    const project = updateProjectText(newProject("Night"), "INT. HOUSE - NIGHT\n\n@மாயா\n**Hello** _world_.", 4);
    const bytes = await projectBytes(project);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("ACT1");
    const desktop = unpackActoneBundle(bytes);
    expect(desktop.scripts[0].content).toBe(project.bundle.scripts[0].content);
    expect(desktop.scripts[0].type).toBe("fountain");
  });
  it("creates and reopens Canvas documents with the desktop file type", async () => {
    const project = addScriptToProject(newProject("Film"), "Storyboard.excalidraw", "canvas");
    const canvas = project.bundle.scripts[project.activeScript];
    expect(canvas).toMatchObject({ type: "canvas", name: "Storyboard", fileName: "files/Storyboard.excalidraw" });
    expect(JSON.parse(canvas.content)).toMatchObject({ type: "excalidraw", version: 2, elements: [] });

    const reopened = await openProject(await projectBytes(project), "Film.actone");
    expect(reopened.bundle.scripts[1]).toMatchObject({ type: "canvas", content: canvas.content });
  });

  it("retains other scripts and metadata when editing one screenplay", async () => {
    const first = newProject();
    first.bundle.scripts.push({ name: "Notes", fileName: "files/Notes.md", type: "markdown", content: "# Keep me", savedContent: "# Keep me" });
    first.bundle.settings = { paperSize: "a4", custom: { keep: true } };
    const loaded = await openProject(await projectBytes(first), "Film.actone");
    const updated = updateProjectText(loaded, "EXT. ROAD - DAY", 0);
    const saved = await projectBytes(updated);
    expect(unpackActoneBundle(saved).scripts[1].content).toBe("# Keep me");
    expect(unpackActoneBundle(saved).settings.custom).toEqual({ keep: true });
  });
  it("rejects damaged projects instead of replacing the draft with empty content", async () => {
    const bytes = zipSync({ "project.json": strToU8('[{"name":"Lost","file":"missing.fountain"}]') });
    await expect(openProject(bytes, "broken.actone")).rejects.toThrow(/missing script/);
    await expect(openProject(new Uint8Array([1, 2, 3]), "bad.actone")).rejects.toThrow();
  });
  it("normalizes Windows newlines on read and preserves non-Latin source", async () => {
    const project = newProject(); project.bundle.scripts[0].content = "@மாயா\r\nவணக்கம்";
    expect((await openProject(await projectBytes(project), "test.actone")).bundle.scripts[0].content).toBe("@மாயா\nவணக்கம்");
  });
  it("preserves filePath across newProject, openProject, and text updates", async () => {
    const project = newProject("Story", "/path/to/Story.actone");
    expect(project.filePath).toBe("/path/to/Story.actone");
    const updated = updateProjectText(project, "EXT. PARK - DAY", 5);
    expect(updated.filePath).toBe("/path/to/Story.actone");
    const loaded = await openProject(await projectBytes(updated), "Story.actone", "/another/path/Story.actone");
    expect(loaded.filePath).toBe("/another/path/Story.actone");
  });
  it("extracts Fountain title correctly from title pages", async () => {
    const { extractFountainTitle } = await import("./project");
    expect(extractFountainTitle("Title: Chinatown\nAuthor: Robert Towne")).toBe("Chinatown");
    expect(extractFountainTitle("TITLE: **BRICK & STEEL**\nCredit: Written by")).toBe("BRICK & STEEL");
    expect(extractFountainTitle("Title: \"Inception\"\nAuthor: Nolan")).toBe("Inception");
    expect(extractFountainTitle("INT. ROOM - DAY\nNo title here")).toBeNull();
  });
  it("resolves semantic title when fileName is numeric SAF ID or Untitled", async () => {
    const project = updateProjectText(newProject("Screenplay"), "Title: Interstellar\n\nINT. SPACE - DAY", 0);
    const bytes = await projectBytes(project);
    const openedWithNumericId = await openProject(bytes, "12");
    expect(openedWithNumericId.name).toBe("Interstellar");

    const openedWithContentUriId = await openProject(bytes, "msf:1000000034");
    expect(openedWithContentUriId.name).toBe("Interstellar");
  });

  it("preserves legitimate numeric project names like 1.actone or 1917", async () => {
    const project = updateProjectText(newProject("1"), "INT. ROOM - DAY\nNo title block.", 0);
    const bytes = await projectBytes(project);
    const opened = await openProject(bytes, "1.actone");
    expect(opened.name).toBe("1");

    const opened1917 = await openProject(bytes, "1917.actone");
    expect(opened1917.name).toBe("1917");
  });

  it("addScriptToProject adds screenplay and sets active index", async () => {
    const { addScriptToProject } = await import("./project");
    const project = newProject("Series");
    expect(project.bundle.scripts).toHaveLength(1);

    const updated = addScriptToProject(project, "Episode 2");
    expect(updated.bundle.scripts).toHaveLength(2);
    expect(updated.bundle.scripts[1].name).toBe("Episode 2");
    expect(updated.bundle.scripts[1].fileName).toBe("files/Episode 2.fountain");
    expect(updated.bundle.scripts[1].type).toBe("fountain");
    expect(updated.activeScript).toBe(1);

    const withProse = addScriptToProject(updated, "Notes", "markdown");
    expect(withProse.bundle.scripts).toHaveLength(3);
    expect(withProse.bundle.scripts[2].fileName).toBe("files/Notes.md");
    expect(withProse.bundle.scripts[2].type).toBe("markdown");
    expect(withProse.activeScript).toBe(2);
  });
});

it("round-trips empty landing pad projects and persists their first script", async () => {
  const empty = newProject("Empty", undefined, true);
  const reopened = await openProject(await projectBytes(empty), "Empty.actone");
  expect(reopened.bundle.scripts).toEqual([]);
  expect(reopened.activeScript).toBe(0);
  const withScript = addScriptToProject(reopened, "Screenplay");
  const imported = updateProjectText(withScript, "INT. ROOM - DAY\n\nHello.", 0);
  const loaded = await openProject(await projectBytes(imported), "Empty.actone");
  expect(loaded.bundle.scripts).toHaveLength(1);
  expect(loaded.bundle.scripts[0].content).toBe(imported.bundle.scripts[0].content);
});
