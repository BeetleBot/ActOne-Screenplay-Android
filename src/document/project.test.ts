import { describe, expect, it } from "vitest";
import { strToU8, unzipSync, zipSync } from "fflate";
import { addScriptToProject, newProject, openProject, projectBytes, updateProjectText } from "./project";
import { unpackActoneBundle } from "../../../ActOne-Screenplay/src/utils/actone";

describe("desktop-compatible project files", () => {
  it("creates genuine ACT1 bundles readable by the desktop implementation", () => {
    const project = updateProjectText(newProject("Night"), "INT. HOUSE - NIGHT\n\n@மாயா\n**Hello** _world_.", 4);
    const bytes = projectBytes(project);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("ACT1");
    const desktop = unpackActoneBundle(bytes);
    expect(desktop.scripts[0].content).toBe(project.bundle.scripts[0].content);
    expect(desktop.scripts[0].type).toBe("fountain");
  });
  it("retains other scripts, metadata and attachments when editing one screenplay", () => {
    const first = newProject();
    first.bundle.scripts.push({ name: "Notes", fileName: "files/Notes.md", type: "markdown", content: "# Keep me", savedContent: "# Keep me" });
    first.bundle.settings = { paperSize: "a4", custom: { keep: true } };
    first.entries["assets/image.bin"] = new Uint8Array([1, 2, 3]);
    const loaded = openProject(projectBytes(first), "Film.actone");
    const updated = updateProjectText(loaded, "EXT. ROAD - DAY", 0);
    const saved = projectBytes(updated);
    expect(unpackActoneBundle(saved).scripts[1].content).toBe("# Keep me");
    expect(unpackActoneBundle(saved).settings.custom).toEqual({ keep: true });
    expect(unzipSync(saved.slice(4))["assets/image.bin"]).toEqual(new Uint8Array([1, 2, 3]));
  });
  it("rejects damaged projects instead of replacing the draft with empty content", () => {
    const bytes = zipSync({ "project.json": strToU8('[{"name":"Lost","file":"missing.fountain"}]') });
    expect(() => openProject(bytes, "broken.actone")).toThrow(/missing script/);
    expect(() => openProject(new Uint8Array([1, 2, 3]), "bad.actone")).toThrow();
  });
  it("normalizes Windows newlines on read and preserves non-Latin source", () => {
    const project = newProject(); project.bundle.scripts[0].content = "@மாயா\r\nவணக்கம்";
    expect(openProject(projectBytes(project), "test.actone").bundle.scripts[0].content).toBe("@மாயா\nவணக்கம்");
  });
  it("preserves filePath across newProject, openProject, and text updates", () => {
    const project = newProject("Story", "/path/to/Story.actone");
    expect(project.filePath).toBe("/path/to/Story.actone");
    const updated = updateProjectText(project, "EXT. PARK - DAY", 5);
    expect(updated.filePath).toBe("/path/to/Story.actone");
    const loaded = openProject(projectBytes(updated), "Story.actone", "/another/path/Story.actone");
    expect(loaded.filePath).toBe("/another/path/Story.actone");
  });
  it("extracts Fountain title correctly from title pages", async () => {
    const { extractFountainTitle } = await import("./project");
    expect(extractFountainTitle("Title: Chinatown\nAuthor: Robert Towne")).toBe("Chinatown");
    expect(extractFountainTitle("TITLE: **BRICK & STEEL**\nCredit: Written by")).toBe("BRICK & STEEL");
    expect(extractFountainTitle("Title: \"Inception\"\nAuthor: Nolan")).toBe("Inception");
    expect(extractFountainTitle("INT. ROOM - DAY\nNo title here")).toBeNull();
  });
  it("resolves semantic title when fileName is numeric SAF ID or Untitled", () => {
    const project = updateProjectText(newProject("Screenplay"), "Title: Interstellar\n\nINT. SPACE - DAY", 0);
    const bytes = projectBytes(project);
    const openedWithNumericId = openProject(bytes, "12");
    expect(openedWithNumericId.name).toBe("Interstellar");

    const openedWithContentUriId = openProject(bytes, "msf:1000000034");
    expect(openedWithContentUriId.name).toBe("Interstellar");
  });

  it("preserves legitimate numeric project names like 1.actone or 1917", () => {
    const project = updateProjectText(newProject("1"), "INT. ROOM - DAY\nNo title block.", 0);
    const bytes = projectBytes(project);
    const opened = openProject(bytes, "1.actone");
    expect(opened.name).toBe("1");

    const opened1917 = openProject(bytes, "1917.actone");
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

it("round-trips empty landing pad projects and persists their first script", () => {
  const empty = newProject("Empty", undefined, true);
  const reopened = openProject(projectBytes(empty), "Empty.actone");
  expect(reopened.bundle.scripts).toEqual([]);
  expect(reopened.activeScript).toBe(0);
  const withScript = addScriptToProject(reopened, "Screenplay");
  const imported = updateProjectText(withScript, "INT. ROOM - DAY\n\nHello.", 0);
  const loaded = openProject(projectBytes(imported), "Empty.actone");
  expect(loaded.bundle.scripts).toHaveLength(1);
  expect(loaded.bundle.scripts[0].content).toBe(imported.bundle.scripts[0].content);
});
