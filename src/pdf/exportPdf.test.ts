import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultPdfSettings } from "./pdfSettings";
import { screenplayPdf } from "./exportPdf";

afterEach(() => vi.unstubAllGlobals());

describe("shared PDF renderer bridge", () => {
  it("forwards the complete export settings and current text to the renderer", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70]);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => bytes.buffer });
    vi.stubGlobal("fetch", fetchMock);
    const settings = defaultPdfSettings();
    settings.paperSize = "a4";
    settings.sceneNumberMode = "mirror";
    settings.elementFormats.lyrics.underline = true;
    settings.watermarkSettings.footerEnabled = true;
    const actual = await screenplayPdf("INT. ROOM - DAY", settings);
    expect(actual).toEqual(bytes);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("/__actone/pdf");
    expect(JSON.parse(request.body)).toEqual({ fountainText: "INT. ROOM - DAY", settings: { ...settings, prose: false } });
  });

  it("reports renderer failure instead of saving a broken document", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, text: async () => "Unable to shape the font." }));
    await expect(screenplayPdf("Action.")).rejects.toThrow("Unable to shape the font.");
  });
});

it("routes Markdown and tables to the desktop prose PDF exporter", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) });
  vi.stubGlobal("fetch", fetchMock);
  await screenplayPdf("# Heading\n\n| A | B |\n|---|---|\n| 1 | 2 |", defaultPdfSettings(), true);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).settings.prose).toBe(true);
});
