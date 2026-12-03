import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addScriptToProject, newProject, projectBytes } from "../../document/project";
import { unpackActoneBundle } from "../../../../ActOne-Screenplay/src/utils/actone";
import { readCharacterProfile, readCharacterProfiles, updateCharacterProfile } from "./xrayProfiles";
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

describe("X-Ray character profiles", () => {
  it("isolates profile changes to the active screenplay and preserves profile fields", () => {
    let project = addScriptToProject(newProject("Film"), "Second script");
    project.bundle.settings.characterProfiles = {
      "files/Screenplay.fountain": { ALICE: { description: "Original", custom: "keep" } },
      "files/Second script.fountain": { BOB: { role: "Supporting" } },
    };
    project = { ...project, activeScript: 0 };
    project = updateCharacterProfile(project, "ALICE", { role: "Protagonist", age: "30" });
    expect(readCharacterProfile(project, "ALICE")).toMatchObject({ description: "Original", custom: "keep", role: "Protagonist", age: "30" });
    expect(readCharacterProfiles({ ...project, activeScript: 1 }).BOB.role).toBe("Supporting");
    expect(readCharacterProfile({ ...project, activeScript: 1 }, "ALICE")).toEqual({});
  });

  it("migrates a shared legacy map without discarding it for other scripts", () => {
    let project = addScriptToProject(newProject("Film"), "Second script");
    project.bundle.settings.characterProfiles = { ALICE: { description: "Legacy" } };
    project = updateCharacterProfile(project, "BOB", { role: "Minor" });
    expect(readCharacterProfile(project, "BOB").role).toBe("Minor");
    expect(readCharacterProfile({ ...project, activeScript: 1 }, "ALICE").description).toBe("Legacy");
  });

  it("round trips profiles through the desktop-compatible project bundle", async () => {
    let project = newProject("Film");
    project = updateCharacterProfile(project, "ALICE", { role: "Protagonist", relationships: [{ target: "BOB", type: "sibling" }] });
    const bytes = await projectBytes(project);
    const desktop = unpackActoneBundle(bytes);
    expect(desktop.settings.characterProfiles[project.bundle.scripts[0].fileName].ALICE).toMatchObject({ role: "Protagonist", relationships: [{ target: "BOB", type: "sibling" }] });
  });
});
