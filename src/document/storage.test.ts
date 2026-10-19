import { describe, expect, it, vi, beforeEach } from "vitest";
import { newProject, projectBytes } from "./project";
import { recordRecentProject, recentDrafts, loadDraft } from "./storage";
import * as files from "../platform/files";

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
    await expect(loadDraft("content://documents/draft")).rejects.toThrow("inaccessible");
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

  it("automatically purges and excludes files that were deleted on disk", async () => {
    const project1 = newProject("Existing Script", "/storage/emulated/0/Documents/Existing.actone");
    const project2 = newProject("Deleted Script", "/storage/emulated/0/Documents/Deleted.actone");

    recordRecentProject(project1);
    recordRecentProject(project2);

    // Mock: Deleted.actone returns false for fileExists
    vi.spyOn(files, "fileExists").mockImplementation(async (path: string) => {
      return path.includes("Existing.actone");
    });

    const recents = await recentDrafts();
    expect(recents).toHaveLength(1);
    expect(recents[0].name).toBe("Existing Script");
    expect(recents.some((r) => r.name === "Deleted Script")).toBe(false);
  });

  it("loads project directly from disk and purges if file is missing", async () => {
    const project = newProject("Disk Script", "/storage/emulated/0/Documents/Disk.actone");
    recordRecentProject(project);

    // Mock readFileFromPath returning valid bytes
    const bytes = projectBytes(project);
    vi.spyOn(files, "readFileFromPath").mockResolvedValue(bytes);

    const loaded = await loadDraft(project.filePath!);
    expect(loaded.name).toBe("Disk Script");

    // When file read returns null (file deleted)
    vi.spyOn(files, "readFileFromPath").mockResolvedValue(null);
    await expect(loadDraft(project.filePath!)).rejects.toThrow(/deleted or moved/i);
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
