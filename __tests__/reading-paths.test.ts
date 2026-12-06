import type { ActiveReadingPath } from "@/types";
import {
  clearActivePath,
  getAllPathProgress,
  getActivePath,
  getPathDayUnlockDate,
  getPathProgress,
  isPathDayUnlocked,
  markPathProgressForVerse,
  setActivePath,
} from "@/lib/reading-paths";

let mockStore = new Map<string, string>();

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStore.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStore.delete(key);
    }),
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach((key) => mockStore.delete(key));
    }),
  },
}));

const active: ActiveReadingPath = {
  pathId: "chapter-2-week",
  startedAt: new Date(2026, 11, 5, 9, 0, 0).toISOString(),
  completedDayIds: [],
  lastCompletedDate: null,
  pausedAt: null,
};

describe("path day unlocking", () => {
  beforeEach(() => mockStore.clear());

  it("unlocks day 1 on the start date and day 2 the next local day", () => {
    expect(getPathDayUnlockDate(active, 1)).toBe("2026-12-05");
    expect(getPathDayUnlockDate(active, 2)).toBe("2026-12-06");
    expect(isPathDayUnlocked(active, 1, "2026-12-05")).toBe(true);
    expect(isPathDayUnlocked(active, 2, "2026-12-05")).toBe(false);
  });

  it("unlocks later days after their date", () => {
    expect(isPathDayUnlocked(active, 4, "2026-12-08")).toBe(true);
  });

  it("crosses month and year boundaries", () => {
    const newYear: ActiveReadingPath = {
      ...active,
      startedAt: new Date(2026, 11, 31, 9, 0, 0).toISOString(),
    };
    expect(getPathDayUnlockDate(newYear, 2)).toBe("2027-01-01");
  });
});

describe("path progress storage", () => {
  beforeEach(() => mockStore.clear());

  it("migrates a legacy single active path into the map", async () => {
    mockStore.set("activeReadingPath", JSON.stringify(active));
    const map = await getAllPathProgress();
    expect(map[active.pathId]).toEqual(active);
    expect(mockStore.has("pathProgress")).toBe(true);
  });

  it("pauses the old path instead of deleting it when switching", async () => {
    await setActivePath("chapter-2-week");
    await setActivePath("seeking-peace");
    const map = await getAllPathProgress();
    expect(map["chapter-2-week"].pausedAt).toBeTruthy();
    expect((await getActivePath())?.pathId).toBe("seeking-peace");
  });

  it("resumes a paused path and clears pausedAt", async () => {
    await setActivePath("chapter-2-week");
    await clearActivePath();
    expect((await getPathProgress("chapter-2-week"))?.pausedAt).toBeTruthy();
    await setActivePath("chapter-2-week");
    expect((await getPathProgress("chapter-2-week"))?.pausedAt).toBeNull();
  });

  it("completes a multi-verse day only when every verse was read", async () => {
    mockStore.set("activeReadingPath", JSON.stringify(active));
    mockStore.set(
      "pathProgress",
      JSON.stringify({ [active.pathId]: active })
    );
    mockStore.set(
      "readingProgress",
      JSON.stringify({
        "2": { versesRead: ["2-1"], totalVerses: 72, isComplete: false },
      })
    );

    const partial = await markPathProgressForVerse("2-1");
    expect(partial.dayCompleted).toBe(false);

    mockStore.set(
      "readingProgress",
      JSON.stringify({
        "2": {
          versesRead: ["2-1", "2-2", "2-3"],
          totalVerses: 72,
          isComplete: false,
        },
      })
    );
    const complete = await markPathProgressForVerse("2-3");
    expect(complete.dayCompleted).toBe(true);
    expect(complete.active?.completedDayIds).toEqual(["day-1"]);
    expect((await getPathProgress(active.pathId))?.completedDayIds).toEqual([
      "day-1",
    ]);
  });
});
