import { describe, expect, it } from "vitest";
import { parseScreenplay } from "../../parser";
import { analyzeXray, summarizeXrayWorld } from "./xrayAnalysis";

const sample = "Title: A Story\nAuthor: Writer\n\nINT. ROOM - DAY\n\nA door opens.\n\nALICE (V.O.)\nHello there.\n\nBOB\nHello Alice.\n\nEXT. PARK - NIGHT\n\nALICE\nGood night.";

describe("X-Ray screenplay analysis", () => {
  it("counts dialogue and action, normalizes character voices, and links shared scenes", () => {
    const report = analyzeXray(parseScreenplay(sample));
    expect(report).toMatchObject({ words: 9, dialogueWords: 6, actionWords: 3 });
    expect(report.characters[0]).toMatchObject({ name: "ALICE", words: 4, speeches: 2, scenes: [1, 2] });
    expect(report.connections).toEqual([{ names: ["ALICE", "BOB"], scenes: [1] }]);
    expect(report.scenes[1].offset).toBe(report.scenes[0].seconds);
  });

  it("keeps original line navigation while excluding Fountain notes", () => {
    const text = "INT. ROOM - DAY\n\nVisible action.\n\n/*\n\nGHOST\nHidden words.\n\n*/\n\n[[A note\nacross lines]]\n\nALICE\nHello.";
    const doc = parseScreenplay(text);
    const report = analyzeXray(doc);
    expect(report.words).toBe(3);
    expect(report.characters.map((character) => character.name)).toEqual(["ALICE"]);
    expect(doc.lines[report.characters[0].firstLine].text).toBe("ALICE");
  });

  it("handles empty documents and invalid reading rates", () => {
    expect(analyzeXray(parseScreenplay("")).seconds).toBe(0);
    expect(analyzeXray(parseScreenplay(sample), 0, Number.NaN).seconds).toBe(analyzeXray(parseScreenplay(sample)).seconds);
  });

  it("summarizes settings, day parts, and locations", () => {
    const world = summarizeXrayWorld(analyzeXray(parseScreenplay(sample)));
    expect(world.settings.find((item) => item.label === "Interior")?.value).toBe(1);
    expect(world.settings.find((item) => item.label === "Exterior")?.value).toBe(1);
    expect(world.times.find((item) => item.label === "Night")?.value).toBe(1);
    expect(world.locations[0]).toMatchObject({ label: "PARK", value: 1 });
  });
});
