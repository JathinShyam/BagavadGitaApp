import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "@/constants/storage-keys";
import {
  getReadingPathById,
  getNextIncompleteDay as getNextDayFromPath,
  isPathComplete as isPathDaysComplete,
  getPathTitle,
  getPathDescription,
  getPathDayTitle,
  type PathDay,
  type ReadingPath,
  READING_PATHS,
} from "@/data/reading-paths";
import { addDaysToDateKey, getLocalDateKey } from "@/lib/date-keys";
import type { ActiveReadingPath, ReadingProgress } from "@/types/reading-progress";

export {
  READING_PATHS,
  getReadingPathById,
  getPathTitle,
  getPathDescription,
  getPathDayTitle,
};
export type { ReadingPath, PathDay, ActiveReadingPath };

export type PathProgressMap = Record<string, ActiveReadingPath>;

export async function getAllPathProgress(): Promise<PathProgressMap> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.PATH_PROGRESS);
    if (raw) return JSON.parse(raw) as PathProgressMap;
    // One-time migration from the single-active-path model.
    const legacyRaw = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_PATH);
    if (!legacyRaw) return {};
    const legacy = JSON.parse(legacyRaw) as ActiveReadingPath;
    const map = { [legacy.pathId]: legacy };
    await AsyncStorage.setItem(STORAGE_KEYS.PATH_PROGRESS, JSON.stringify(map));
    return map;
  } catch {
    return {};
  }
}

export async function savePathProgressMap(map: PathProgressMap): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.PATH_PROGRESS, JSON.stringify(map));
}

export async function getPathProgress(
  pathId: string
): Promise<ActiveReadingPath | null> {
  const map = await getAllPathProgress();
  return map[pathId] ?? null;
}

export async function resumePath(pathId: string): Promise<ActiveReadingPath> {
  return setActivePath(pathId);
}

export async function getActivePath(): Promise<ActiveReadingPath | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_PATH);
    if (!raw) return null;
    const active = JSON.parse(raw) as ActiveReadingPath;
    return active.pausedAt ? null : active;
  } catch {
    return null;
  }
}

export async function setActivePath(pathId: string): Promise<ActiveReadingPath> {
  const current = await getActivePath();
  const map = await getAllPathProgress();

  // Switching paths pauses the old one instead of wiping it.
  if (current && current.pathId !== pathId) {
    map[current.pathId] = { ...current, pausedAt: new Date().toISOString() };
  }

  const existing = map[pathId];
  const payload: ActiveReadingPath = {
    pathId,
    startedAt: existing?.startedAt ?? new Date().toISOString(),
    completedDayIds: existing?.completedDayIds ?? [],
    lastCompletedDate: existing?.lastCompletedDate ?? null,
    pausedAt: null,
  };
  map[pathId] = payload;
  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_PATH, JSON.stringify(payload)),
    savePathProgressMap(map),
  ]);
  return payload;
}

export async function clearActivePath(): Promise<void> {
  const current = await getActivePath();
  if (current) {
    const map = await getAllPathProgress();
    map[current.pathId] = { ...current, pausedAt: new Date().toISOString() };
    await savePathProgressMap(map);
  }
  await AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_PATH);
}

/** Local calendar date when a path day unlocks. Day 1 unlocks on start day. */
export function getPathDayUnlockDate(
  active: ActiveReadingPath,
  dayNumber: number
): string {
  const startKey = getLocalDateKey(new Date(active.startedAt));
  return addDaysToDateKey(startKey, Math.max(0, dayNumber - 1));
}

export function isPathDayUnlocked(
  active: ActiveReadingPath,
  dayNumber: number,
  todayKey: string = getLocalDateKey()
): boolean {
  return getPathDayUnlockDate(active, dayNumber) <= todayKey;
}

export async function saveActivePath(path: ActiveReadingPath): Promise<void> {
  // Keep both stores in sync. The map is what the path picker and paused-path
  // UI read; writing only ACTIVE_PATH left completed days stale.
  const map = await getAllPathProgress();
  map[path.pathId] = path;
  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_PATH, JSON.stringify(path)),
    savePathProgressMap(map),
  ]);
}

export function getNextIncompleteDay(
  path: ReadingPath,
  active: ActiveReadingPath
): PathDay | null {
  return getNextDayFromPath(path, active.completedDayIds);
}

export function isPathComplete(path: ReadingPath, active: ActiveReadingPath): boolean {
  return isPathDaysComplete(path, active.completedDayIds);
}

/**
 * When a verse is read, complete the path day that contains it (if active).
 */
let pathWriteQueue: Promise<unknown> = Promise.resolve();

export async function markPathProgressForVerse(verseId: string): Promise<{
  dayCompleted: boolean;
  pathCompleted: boolean;
  active: ActiveReadingPath | null;
}> {
  const task = pathWriteQueue.then(async () => {
    const active = await getActivePath();
    if (!active) return { dayCompleted: false, pathCompleted: false, active: null };

    const path = getReadingPathById(active.pathId);
    if (!path) return { dayCompleted: false, pathCompleted: false, active };

    const day = path.days.find(
      (d) => d.verseIds.includes(verseId) && !active.completedDayIds.includes(d.id)
    );
    if (!day) return { dayCompleted: false, pathCompleted: false, active };

    if (!isPathDayUnlocked(active, day.day)) {
      return { dayCompleted: false, pathCompleted: false, active };
    }

    // A path day is complete only when every verse in it has been read.
    const rawProgress = await AsyncStorage.getItem(STORAGE_KEYS.READING_PROGRESS);
    const progress = rawProgress ? (JSON.parse(rawProgress) as ReadingProgress) : {};
    const allRead = day.verseIds.every((id) => {
      const [chapterId] = id.split("-");
      return progress[chapterId]?.versesRead?.includes(id) ?? false;
    });
    if (!allRead) return { dayCompleted: false, pathCompleted: false, active };

    const next: ActiveReadingPath = {
      ...active,
      completedDayIds: [...active.completedDayIds, day.id],
      lastCompletedDate: getLocalDateKey(),
    };
    await saveActivePath(next);
    const pathCompleted = isPathComplete(path, next);
    return { dayCompleted: true, pathCompleted, active: next };
  });
  pathWriteQueue = task.catch(() => {});
  return task;
}
