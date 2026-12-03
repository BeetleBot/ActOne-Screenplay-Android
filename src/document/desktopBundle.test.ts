import { afterEach, describe, expect, it, vi } from "vitest";
import { packActoneBundle, packActoneBundleAsync, readActoneBundle, saveActoneBundle, unpackActoneBundle } from "./desktopBundle";

const mockInvoke = vi.fn();

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => mockInvoke(...args),
}));

afterEach(() => {
  mockInvoke.mockReset();
  delete (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

describe("desktopBundle native bridge", () => {
  it("delegates unpack, pack, read, and save to Rust when running in Tauri", async () => {
    (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    const sampleBundle = {
      scripts: [{ name: "Main", fileName: "files/Main.fountain", type: "fountain" as const, content: "INT. LAB", savedContent: "" }],
      settings: { paperSize: "a4" },
      isLegacy: false,
    };
    mockInvoke
      .mockResolvedValueOnce(sampleBundle)
      .mockResolvedValueOnce([65, 67, 84, 49])
      .mockResolvedValueOnce([65, 67, 84, 49])
      .mockResolvedValueOnce(sampleBundle)
      .mockResolvedValueOnce(undefined);

    const inputBytes = new Uint8Array([1, 2, 3, 4]);
    const unpacked = await unpackActoneBundle(inputBytes, "Main");
    expect(unpacked).toEqual(sampleBundle);
    expect(mockInvoke).toHaveBeenNthCalledWith(1, "unpack_actone_bundle", {
      bytes: [1, 2, 3, 4],
      bundleName: "Main",
    });

    const packed = await packActoneBundle(sampleBundle.scripts, sampleBundle.settings);
    expect(packed).toEqual(new Uint8Array([65, 67, 84, 49]));
    expect(mockInvoke).toHaveBeenNthCalledWith(2, "pack_actone_bundle", {
      scripts: sampleBundle.scripts,
      settings: sampleBundle.settings,
    });

    const packedAsync = await packActoneBundleAsync(sampleBundle.scripts, sampleBundle.settings);
    expect(packedAsync).toEqual(new Uint8Array([65, 67, 84, 49]));
    expect(mockInvoke).toHaveBeenNthCalledWith(3, "pack_actone_bundle", {
      scripts: sampleBundle.scripts,
      settings: sampleBundle.settings,
    });

    const read = await readActoneBundle("/tmp/Main.actone", "Main");
    expect(read).toEqual(sampleBundle);
    expect(mockInvoke).toHaveBeenNthCalledWith(4, "read_actone_bundle", {
      path: "/tmp/Main.actone",
      bundleName: "Main",
    });

    await saveActoneBundle("/tmp/Main.actone", sampleBundle.scripts, sampleBundle.settings);
    expect(mockInvoke).toHaveBeenNthCalledWith(5, "save_actone_bundle", {
      path: "/tmp/Main.actone",
      scripts: sampleBundle.scripts,
      settings: sampleBundle.settings,
    });
  });

  it("throws when Tauri native file service is unavailable", async () => {
    const scripts = [{ name: "Main", fileName: "files/Main.fountain", type: "fountain" as const, content: "INT. ROOM - DAY", savedContent: "" }];
    await expect(packActoneBundle(scripts, {})).rejects.toThrow("native file service is unavailable");
    await expect(unpackActoneBundle(new Uint8Array([1, 2, 3]), "Main")).rejects.toThrow("native file service is unavailable");
    expect(mockInvoke).not.toHaveBeenCalled();
  });
});
