import { afterEach, describe, expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importScreenplay, screenplayExportBytes } from "./screenplayTransfer";

const mockInvoke = vi.fn();

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => mockInvoke(...args),
}));

afterEach(() => {
  mockInvoke.mockReset();
  delete (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
});

const encode = (text: string) => new TextEncoder().encode(text);

describe("screenplay import", () => {
  it("normalizes Fountain line endings", async () => {
    const result = await importScreenplay({ name: "Draft.fountain", bytes: encode("INT. ROOM\r\n\r\nAction\r\n") });
    expect(result).toBe("INT. ROOM\n\nAction");
  });

  it("converts Final Draft paragraphs with desktop formatting", async () => {
    const xml = '<FinalDraft><Content><Paragraph Type="Scene Heading"><Text>INT. ROOM - DAY</Text></Paragraph><Paragraph Type="Action"><Text Style="Bold">Hello</Text></Paragraph></Content></FinalDraft>';
    const result = await importScreenplay({ name: "Draft.fdx", bytes: encode(xml) });
    expect(result).toContain(".INT. ROOM - DAY");
    expect(result).toContain("!**Hello**");
  });

  it("reads Fade In document XML from the archive", async () => {
    const xml = '<fadein><paras><para><style basestyle="Scene Heading"/><text>INT. ROOM - DAY</text></para></paras></fadein>';
    const bytes = zipSync({ "document.xml": strToU8(xml) });
    const result = await importScreenplay({ name: "Draft.fadein", bytes });
    expect(result).toContain("INT. ROOM - DAY");
  });

  it("rejects an unsupported file", async () => {
    await expect(importScreenplay({ name: "Draft.docx", bytes: encode("x") }))
      .rejects.toThrow("Choose a PDF");
  });
});

describe("screenplay export", () => {
  it("applies desktop Fountain cleaning and option flags", async () => {
    const source = "Title: Draft\n\n# Act One\n\nINT. ROOM - DAY [[color red]]\n\n= Synopsis\n\nAction. [[marker red: note]]";
    const bytes = await screenplayExportBytes(source, {
      format: "fountain", titlePage: false, sections: false, synopses: false,
    });
    const result = new TextDecoder().decode(bytes);
    expect(result).toContain("INT. ROOM - DAY");
    expect(result).not.toContain("Title:");
    expect(result).not.toContain("# Act One");
    expect(result).not.toContain("= Synopsis");
    expect(result).not.toContain("[[color");
    expect(result).not.toContain("[[marker");
  });

  it("shows that PDF import needs the Android native converter in a browser", async () => {
    await expect(importScreenplay({ name: "Draft.pdf", bytes: encode("%PDF") }))
      .rejects.toThrow("Android app");
  });

  it("shows that FDX export needs the Android native converter in a browser", async () => {
    await expect(screenplayExportBytes("INT. ROOM", {
      format: "fdx", titlePage: true, sections: false, synopses: false,
    })).rejects.toThrow("Android app");
  });

  it("delegates FDX/FadeIn import and Fountain export prep to Rust when running in Tauri", async () => {
    (window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {};
    mockInvoke
      .mockResolvedValueOnce(".INT. ROOM - DAY\n\nAction.")
      .mockResolvedValueOnce("INT. ROOM - DAY\n");

    const fdxBytes = encode("<FinalDraft/>");
    const imported = await importScreenplay({ name: "Script.fdx", bytes: fdxBytes });
    expect(imported).toBe(".INT. ROOM - DAY\n\nAction.");
    expect(mockInvoke).toHaveBeenNthCalledWith(1, "import_script_content", {
      name: "Script.fdx",
      bytes: Array.from(fdxBytes),
    });

    const exported = await screenplayExportBytes("int. room - day", {
      format: "fountain",
      titlePage: false,
      sections: false,
      synopses: false,
    });
    expect(new TextDecoder().decode(exported)).toBe("INT. ROOM - DAY\n");
    expect(mockInvoke).toHaveBeenNthCalledWith(2, "prepare_fountain_export", {
      rawText: "int. room - day",
      options: {
        titlePage: false,
        sections: false,
        synopses: false,
      },
    });
  });
});

