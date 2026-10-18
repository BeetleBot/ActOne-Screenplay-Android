import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNative, pickSaveLocation, writeToPath } from "./files";

describe("platform files", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("identifies web environment when Tauri internals are not present", () => {
    expect(isNative()).toBe(false);
  });

  it("pickSaveLocation returns null when user cancels prompt", async () => {
    vi.spyOn(window, "prompt").mockReturnValue(null);
    const result = await pickSaveLocation("Untitled.actone");
    expect(result).toBeNull();
  });

  it("pickSaveLocation returns formatted browser download path when name is entered", async () => {
    vi.spyOn(window, "prompt").mockReturnValue("MyMovie");
    const result = await pickSaveLocation("Untitled.actone");
    expect(result).toBe("browser-download:MyMovie.actone");
  });

  it("writeToPath with browser-download triggers actone-download event and creates download link", async () => {
    const eventSpy = vi.fn();
    window.addEventListener("actone-download", eventSpy);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    const bytes = new Uint8Array([65, 67, 84, 49]);
    const success = await writeToPath("browser-download:TestFile.actone", bytes);

    expect(success).toBe(true);
    expect(eventSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    window.removeEventListener("actone-download", eventSpy);
  });

  it("getDisplayName returns null in web/non-native environment", async () => {
    const { getDisplayName } = await import("./files");
    const name = await getDisplayName("content://some/path/12");
    expect(name).toBeNull();
  });

  it("resolveFilePath returns null in web/non-native environment", async () => {
    const { resolveFilePath } = await import("./files");
    const resolved = await resolveFilePath("content://some/path/12");
    expect(resolved).toBeNull();
  });

  it("checkStoragePermission returns true in web environment", async () => {
    const { checkStoragePermission } = await import("./files");
    const granted = await checkStoragePermission();
    expect(granted).toBe(true);
  });

  it("requestStoragePermission completes without error in web environment", async () => {
    const { requestStoragePermission } = await import("./files");
    await expect(requestStoragePermission()).resolves.toBeUndefined();
  });
});
