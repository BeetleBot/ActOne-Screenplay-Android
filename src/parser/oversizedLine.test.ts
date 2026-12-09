import { describe, expect, it } from "vitest";
import { parseScreenplay } from "./FountainParser";
describe("oversized source lines", () => {
  it.each(["letter", "a4"] as const)("terminates and preserves text on %s", (size) => {
    const text = "INT. ROOM - DAY\n\n" + "A very long action sentence. ".repeat(2000) + "\n\nNext action.";
    const doc = parseScreenplay(text, size);
    expect(doc.screenplayText).toBe(text);
    const breaks = doc.pageBreaks ?? [];
    expect(breaks.length).toBeLessThan(doc.lines.length + 1);
    expect(breaks).toEqual([...new Set(breaks)].sort((left, right) => left - right));
  });

  it("keeps an unbroken data URL and the following scene intact", () => {
    const imageLine = "![Picture](data:image/png;base64," + "A".repeat(100_000) + ")";
    const text = imageLine + "\n\nINT. STUDIO - DAY";
    const doc = parseScreenplay(text);
    expect(doc.screenplayText).toBe(text);
    expect(doc.lines.map((line) => line.text)).toEqual([imageLine, "", "INT. STUDIO - DAY"]);
  });
});
