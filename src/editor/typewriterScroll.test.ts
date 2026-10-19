import { describe, expect, it } from "vitest";
import { TypewriterScroll } from "./typewriterScroll";

describe("typewriter scrolling", () => {
  it("allows navigation and selection without pulling back to the cursor", () => {
    const scrolling = new TypewriterScroll();
    scrolling.navigate();
    expect(scrolling.shouldCenter(false, false)).toBe(false);
    expect(scrolling.shouldCenter(false, false)).toBe(false);
    expect(scrolling.shouldCenter(true, false)).toBe(true);
  });

  it("does not interrupt IME composition", () => {
    const scrolling = new TypewriterScroll();
    expect(scrolling.shouldCenter(true, true)).toBe(false);
    expect(scrolling.shouldCenter(true, false)).toBe(true);
  });
});
