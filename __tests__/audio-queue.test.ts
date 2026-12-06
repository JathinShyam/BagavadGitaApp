import {
  buildPlayableQueue,
  formatAudioClock,
  getNextQueueIndex,
  getPreviousQueueIndex,
  parseAudioQueuePosition,
  serializeAudioQueuePosition,
} from "@/lib/audio-queue";

describe("audio queue helpers", () => {
  it("round-trips a valid position and rejects mismatched chapters", () => {
    const position = { chapterId: 2, verseId: "2-47" };
    expect(parseAudioQueuePosition(serializeAudioQueuePosition(position))).toEqual(
      position
    );
    expect(
      parseAudioQueuePosition(JSON.stringify({ chapterId: 2, verseId: "3-1" }))
    ).toBeNull();
    expect(parseAudioQueuePosition("not json")).toBeNull();
    expect(parseAudioQueuePosition(JSON.stringify({ chapterId: 99, verseId: "99-1" }))).toBeNull();
  });

  it("builds a queue only from entries with audio", () => {
    expect(
      buildPlayableQueue(2, ["1", "2", "3"], (verse) => verse !== "2")
    ).toEqual(["2-1", "2-3"]);
  });

  it("stops at the end and clamps previous to the first entry", () => {
    expect(getNextQueueIndex(0, 2)).toBe(1);
    expect(getNextQueueIndex(1, 2)).toBeNull();
    expect(getPreviousQueueIndex(0)).toBe(0);
    expect(getPreviousQueueIndex(2)).toBe(1);
  });

  it("formats elapsed audio time", () => {
    expect(formatAudioClock(0)).toBe("0:00");
    expect(formatAudioClock(65_000)).toBe("1:05");
  });
});
