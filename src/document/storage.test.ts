import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { newProject, updateProjectText } from "./project";
import { loadDraft, queueDraftSave, recentDrafts } from "./storage";

describe("local draft recovery", () => {
  it("keeps the latest queued revision and cursor across reopening", async () => {
    const project = newProject("Recovery", "/storage/emulated/0/Documents/Recovery.actone");
    const earlier = updateProjectText(project, "Old", 1);
    const latest = updateProjectText(project, "New **draft**", 8);
    await Promise.all([queueDraftSave(earlier), queueDraftSave(latest)]);
    const recovered = await loadDraft(project.id);
    expect(recovered.bundle.scripts[0].content).toBe("New **draft**");
    expect(recovered.cursor).toBe(8);
    expect(recovered.filePath).toBe("/storage/emulated/0/Documents/Recovery.actone");
    expect((await recentDrafts()).some(item => item.id === project.id)).toBe(true);
  });
});

