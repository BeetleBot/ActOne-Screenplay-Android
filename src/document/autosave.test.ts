import { describe, expect, it } from "vitest";
import { projectNameFromPath, shouldTriggerAutosave } from "../App";

describe("autosave timing rules", () => {
  it("respects the selected desktop save interval while waiting for idle", () => {
    expect(shouldTriggerAutosave(30000, 2000, 30000)).toBe(true);
    expect(shouldTriggerAutosave(120000, 3000, 300000)).toBe(false);
    expect(shouldTriggerAutosave(300000, 500, 300000)).toBe(false);
    expect(shouldTriggerAutosave(300000, 2000, 300000)).toBe(true);
  });
  it("does not trigger autosave before 1 minute has elapsed, even if idle", () => {
    // 30 seconds since last save, 5 seconds idle
    expect(shouldTriggerAutosave(30_000, 5_000)).toBe(false);
    // 59.9 seconds since last save, 10 seconds idle
    expect(shouldTriggerAutosave(59_900, 10_000)).toBe(false);
  });

  it("does not trigger autosave if 1 minute has elapsed but user is actively typing (< 2s idle)", () => {
    // 65 seconds since last save, but typed 500ms ago
    expect(shouldTriggerAutosave(65_000, 500)).toBe(false);
    // 120 seconds since last save, but typed 1.5s ago
    expect(shouldTriggerAutosave(120_000, 1_500)).toBe(false);
    // Exactly 1.99s idle
    expect(shouldTriggerAutosave(60_000, 1_990)).toBe(false);
  });

  it("triggers autosave when at least 1 minute has elapsed AND user has stopped typing for at least 2 seconds", () => {
    // Exactly 60s since save and 2s idle
    expect(shouldTriggerAutosave(60_000, 2_000)).toBe(true);
    // 75s since save and 3s idle
    expect(shouldTriggerAutosave(75_000, 3_000)).toBe(true);
    // 5 minutes since save and 30s idle
    expect(shouldTriggerAutosave(300_000, 30_000)).toBe(true);
  });
});

describe("projectNameFromPath", () => {
  it("extracts clean project name from various path formats", () => {
    expect(projectNameFromPath("C:\\Users\\nkr\\Documents\\MyScreenplay.actone")).toBe("MyScreenplay");
    expect(projectNameFromPath("/storage/emulated/0/Documents/FeatureFilm.actone")).toBe("FeatureFilm");
    expect(projectNameFromPath("browser-download:PilotEpisode.actone")).toBe("PilotEpisode");
    expect(projectNameFromPath("browser-handle:1729000000:ShortStory.actone")).toBe("ShortStory");
    expect(projectNameFromPath("")).toBe("Untitled");
    // Android ContentProvider numeric document IDs (e.g. /12 or /1000000034) fall back to clean title
    expect(projectNameFromPath("content://com.android.providers.downloads.documents/document/12", "MyScreenplay")).toBe("MyScreenplay");
    expect(projectNameFromPath("content://com.android.providers.downloads.documents/document/1000000034")).toBe("Untitled");
  });
});
