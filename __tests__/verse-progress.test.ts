import {
  countVersesInEntry,
  getCoveredVerseCount,
} from "@/lib/verse-progress";

describe("verse coverage", () => {
  it("counts a combined passage as every verse it covers", () => {
    expect(countVersesInEntry("8-12")).toBe(5);
    expect(getCoveredVerseCount(13, ["13-8-12"], 35)).toBe(5);
  });

  it("does not double count overlapping or repeated passages", () => {
    expect(
      getCoveredVerseCount(2, ["2-47", "2-47", "2-48"], 72)
    ).toBe(2);
  });

  it("clamps combined ranges to the chapter total", () => {
    expect(getCoveredVerseCount(1, ["1-45-47"], 47)).toBe(3);
    expect(getCoveredVerseCount(1, ["1-47-50"], 47)).toBe(1);
  });

  it("ignores keys from other chapters", () => {
    expect(getCoveredVerseCount(2, ["2-47", "3-1"], 72)).toBe(1);
  });
});
