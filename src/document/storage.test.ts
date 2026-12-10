import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { newProject, openProject, projectBytes } from "./project";
import { recordRecentProject, recentDrafts, loadDraft } from "./storage";
import * as files from "../platform/files";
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

describe("recent project storage and live disk verification", () => {
  it("retains bookmarks while storage permission is denied", async () => {
    window.localStorage.clear();
    const permission = vi.spyOn(files, "checkStoragePermission").mockResolvedValue(false);
    const exists = vi.spyOn(files, "fileExists").mockResolvedValue(false);
    recordRecentProject(newProject("Draft", "content://documents/draft"));
    expect(await recentDrafts()).toHaveLength(1);
    expect(exists).not.toHaveBeenCalled();
    permission.mockRestore();
  });

  it("retains inaccessible documents instead of treating them as deleted", async () => {
    vi.spyOn(files, "fileExists").mockResolvedValue(null);
    vi.spyOn(files, "readFileFromPath").mockResolvedValue(null);
    recordRecentProject(newProject("Draft", "content://documents/draft"));
    expect(await recentDrafts()).toHaveLength(1);
    await expect(loadDraft("content://documents/draft")).rejects.toThrow(/access failed|preserved/i);
    expect(await recentDrafts()).toHaveLength(1);
  });
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("records recent project bookmarks without duplicating binary bytes", async () => {
    vi.spyOn(files, "fileExists").mockResolvedValue(true);

    const project = newProject("My Screenplay", "/storage/emulated/0/Documents/Script.actone");
    recordRecentProject(project);

    const recents = await recentDrafts();
    expect(recents).toHaveLength(1);
    expect(recents[0].name).toBe("My Screenplay");
    expect(recents[0].filePath).toBe("/storage/emulated/0/Documents/Script.actone");
  });

  it("restores project details from a reopened bundle and clears a removed cover", async () => {
    const path = "/storage/emulated/0/Documents/Script.actone";
    const project = newProject("Script", path);
    const cover = "data:image/jpeg;base64,Y292ZXI=";
    Object.assign(project.bundle.settings, {
      projectGenre: "Thriller", projectLogline: "A witness vanishes.", projectThumbnail: cover,
    });
    const reopened = await openProject(await projectBytes(project), "Script.actone", path);
    recordRecentProject(reopened);
    expect((await recentDrafts())[0]).toMatchObject({ genre: "Thriller", logline: "A witness vanishes.", thumbnailSrc: cover });
    reopened.bundle.settings.projectThumbnail = null;
    recordRecentProject(await openProject(await projectBytes(reopened), "Script.actone", path));
    expect((await recentDrafts())[0].thumbnailSrc).toBeUndefined();
  });

  it("never removes recent entry merely because read failed", async () => {
    const project = newProject("Disk Script", "/storage/emulated/0/Documents/Disk.actone");
    recordRecentProject(project);

    // Mock readFileFromPath returning valid bytes
    const bytes = await projectBytes(project);
    vi.spyOn(files, "readFileFromPath").mockResolvedValue(bytes);

    const loaded = await loadDraft(project.filePath!);
    expect(loaded.name).toBe("Disk Script");

    // When file read returns null (access failed)
    vi.spyOn(files, "readFileFromPath").mockResolvedValue(null);
    await expect(loadDraft(project.filePath!)).rejects.toThrow(/access failed|preserved/i);
    const recents = await recentDrafts();
    expect(recents).toHaveLength(1);
  });

  it("does not store projects in recents if they lack a filePath", async () => {
    const memoryDraft = newProject("Unsaved Draft");
    recordRecentProject(memoryDraft);

    const recents = await recentDrafts();
    expect(recents).toHaveLength(0);
  });

  it("removes recent project bookmark when removeRecentProject is called", async () => {
    vi.spyOn(files, "fileExists").mockResolvedValue(true);

    const project1 = newProject("Keep Me", "/storage/emulated/0/Documents/Keep.actone");
    const project2 = newProject("Remove Me", "/storage/emulated/0/Documents/Remove.actone");

    recordRecentProject(project1);
    recordRecentProject(project2);

    let recents = await recentDrafts();
    expect(recents).toHaveLength(2);

    const { removeRecentProject } = await import("./storage");
    removeRecentProject(project2.filePath!);

    recents = await recentDrafts();
    expect(recents).toHaveLength(1);
    expect(recents[0].name).toBe("Keep Me");
    expect(recents.some((r) => r.name === "Remove Me")).toBe(false);
  });
});
