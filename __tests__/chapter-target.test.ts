import { pickTargetVerse } from "@/lib/chapter-target";

const verses = [
  { verse_number: "47" },
  { verse_number: "48" },
  { verse_number: "49" },
  { verse_number: "50" },
];
const chapterId = 2;

function target(last: string | null, read: string[]) {
  return pickTargetVerse(chapterId, verses, last, (number) =>
    read.includes(number)
  )?.verse_number;
}

describe("pickTargetVerse", () => {
  it("returns the first passage when nothing is read", () => {
    expect(target(null, [])).toBe("47");
  });

  it("returns the passage after the last read, not the first unread", () => {
    expect(target("2-48", ["47", "48"])).toBe("49");
  });

  it("continues after the last read even when earlier passages are unread", () => {
    expect(target("2-49", ["49"])).toBe("50");
  });

  it("returns the last read passage when everything is read", () => {
    expect(target("2-49", ["47", "48", "49", "50"])).toBe("49");
  });

  it("returns the final passage when all read with no last position", () => {
    expect(target(null, ["47", "48", "49", "50"])).toBe("50");
  });
});
