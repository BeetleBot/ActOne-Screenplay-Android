import { beforeEach, describe, expect, it, vi } from "vitest";
import { newProject } from "./project";
import { saveProjectToFile } from "./saveProject";
import { writeToPath } from "../platform/files";
import { recordRecentProject } from "./storage";

vi.mock("../platform/files", () => ({ writeToPath: vi.fn() }));
vi.mock("./storage", () => ({ recordRecentProject: vi.fn() }));

describe("saving a project", () => {
  beforeEach(() => vi.resetAllMocks());

  it("records Recents only after a successful write", async () => {
    vi.mocked(writeToPath).mockResolvedValue(true);
    const project = newProject("Draft", "content://documents/draft");
    await saveProjectToFile(project);
    expect(writeToPath).toHaveBeenCalledWith(project.filePath, expect.any(Uint8Array));
    expect(recordRecentProject).toHaveBeenCalledWith(project);
  });

  it("preserves the file location and reports permission failures", async () => {
    vi.mocked(writeToPath).mockRejectedValue(new Error("Permission denied"));
    const project = newProject("Draft", "/Documents/Draft.actone");
    await expect(saveProjectToFile(project)).rejects.toThrow("Permission denied");
    expect(project.filePath).toBe("/Documents/Draft.actone");
    expect(recordRecentProject).not.toHaveBeenCalled();
  });

  it("never reports a failed write or a missing location as saved", async () => {
    await expect(saveProjectToFile(newProject())).rejects.toThrow("save location");
    vi.mocked(writeToPath).mockResolvedValue(false);
    await expect(saveProjectToFile(newProject("Draft", "/Draft.actone"))).rejects.toThrow("unsaved");
    expect(recordRecentProject).not.toHaveBeenCalled();
  });
});
