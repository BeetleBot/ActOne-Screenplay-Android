import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNative, pickSaveLocation, writeToPath } from "./files";
import * as documents from "./documentPicker";

describe("platform files", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as unknown as { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__;
    vi.doUnmock("@tauri-apps/api/core");
    vi.doUnmock("@tauri-apps/plugin-fs");
  });

  it("fails closed when the native permission bridge is unavailable", async () => {
    (window as unknown as { __TAURI_INTERNALS__: object }).__TAURI_INTERNALS__ = {};
    vi.doMock("@tauri-apps/api/core", () => ({ invoke: vi.fn().mockRejectedValue(new Error("JNI unavailable")) }));
    const { checkStoragePermission } = await import("./files");
    expect(await checkStoragePermission()).toBe(false);
  });

  it("keeps the persisted Android document URI as the save location", async () => {
    vi.spyOn(documents, "usesAndroidDocuments").mockReturnValue(true);
    const picker = vi.spyOn(documents, "pickAndroidDocument").mockResolvedValue("content://documents/new-script");
    expect(await pickSaveLocation("Draft.actone")).toBe("content://documents/new-script");
    expect(picker).toHaveBeenCalledWith("Draft.actone", "application/octet-stream");
  });

  it("reads opened Android documents through their granted URI", async () => {
    (window as unknown as { __TAURI_INTERNALS__: object }).__TAURI_INTERNALS__ = {};
    vi.spyOn(documents, "usesAndroidDocuments").mockReturnValue(true);
    vi.spyOn(documents, "pickAndroidDocument").mockResolvedValue("content://documents/script");
    vi.doMock("@tauri-apps/api/core", () => ({ invoke: vi.fn().mockResolvedValue("Draft.actone") }));
    const readFile = vi.fn().mockResolvedValue(new Uint8Array([1, 2]));
    vi.doMock("@tauri-apps/plugin-fs", () => ({ readFile }));
    const { pickProject } = await import("./files");
    const file = await pickProject();
    expect(file?.path).toBe("content://documents/script");
    expect(file?.name).toBe("Draft.actone");
    expect(readFile).toHaveBeenCalledWith("content://documents/script");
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

  describe("fileExists", () => {
    it("returns false for empty path", async () => {
      const { fileExists } = await import("./files");
      expect(await fileExists("")).toBe(false);
    });

    it("returns false for non-native regular path", async () => {
      const { fileExists } = await import("./files");
      expect(await fileExists("/storage/emulated/0/test.actone")).toBe(false);
    });

    it("checks native check_file_exists when in native environment", async () => {
      const invokeMock = vi.fn().mockResolvedValue(true);
      vi.doMock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

      // Simulate native environment
      (window as unknown as { __TAURI_INTERNALS__: object }).__TAURI_INTERNALS__ = {};

      const { fileExists } = await import("./files");
      const exists = await fileExists("/storage/emulated/0/Documents/Script.actone");

      expect(exists).toBe(true);
      expect(invokeMock).toHaveBeenCalledWith("check_file_exists", {
        path: "/storage/emulated/0/Documents/Script.actone",
      });

      delete (window as unknown as { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__;
      vi.doUnmock("@tauri-apps/api/core");
    });

    it("falls back to plugin-fs exists if check_file_exists command is unavailable", async () => {
      const invokeMock = vi.fn().mockRejectedValue(new Error("Command not found"));
      const existsMock = vi.fn().mockResolvedValue(true);
      vi.doMock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));
      vi.doMock("@tauri-apps/plugin-fs", () => ({ exists: existsMock }));

      (window as unknown as { __TAURI_INTERNALS__: object }).__TAURI_INTERNALS__ = {};

      const { fileExists } = await import("./files");
      const exists = await fileExists("/storage/emulated/0/fallback.actone");

      expect(exists).toBe(true);
      expect(existsMock).toHaveBeenCalledWith("/storage/emulated/0/fallback.actone");

      delete (window as unknown as { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__;
      vi.doUnmock("@tauri-apps/api/core");
      vi.doUnmock("@tauri-apps/plugin-fs");
    });

    it("returns unknown when both native checks throw", async () => {
      const invokeMock = vi.fn().mockRejectedValue(new Error("Denied"));
      const existsMock = vi.fn().mockRejectedValue(new Error("Denied"));
      vi.doMock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));
      vi.doMock("@tauri-apps/plugin-fs", () => ({ exists: existsMock }));

      (window as unknown as { __TAURI_INTERNALS__: object }).__TAURI_INTERNALS__ = {};

      const { fileExists } = await import("./files");
      const exists = await fileExists("/storage/emulated/0/denied.actone");

      expect(exists).toBeNull();

      delete (window as unknown as { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__;
      vi.doUnmock("@tauri-apps/api/core");
      vi.doUnmock("@tauri-apps/plugin-fs");
    });
  });

  describe("readFileFromPath", () => {
    it("returns null for empty path", async () => {
      const { readFileFromPath } = await import("./files");
      expect(await readFileFromPath("")).toBeNull();
    });

    it("reads via plugin-fs in native environment", async () => {
      const sampleBytes = new Uint8Array([1, 2, 3]);
      const readFileMock = vi.fn().mockResolvedValue(sampleBytes);
      vi.doMock("@tauri-apps/plugin-fs", () => ({ readFile: readFileMock }));

      (window as unknown as { __TAURI_INTERNALS__: object }).__TAURI_INTERNALS__ = {};

      const { readFileFromPath } = await import("./files");
      const result = await readFileFromPath("/storage/emulated/0/script.actone");

      expect(result).toEqual(sampleBytes);
      expect(readFileMock).toHaveBeenCalledWith("/storage/emulated/0/script.actone");

      delete (window as unknown as { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__;
      vi.doUnmock("@tauri-apps/plugin-fs");
    });
  });
});
