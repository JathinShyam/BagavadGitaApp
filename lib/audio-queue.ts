/**
 * Pure helpers for chapter audio queues.
 *
 * Kept free of React Native / Expo imports so queue behaviour can be tested
 * without a native audio player.
 */

export type AudioQueuePosition = {
  chapterId: number;
  verseId: string;
};

const VERSE_ID = /^\d{1,2}-\d+(?:-\d+)?$/;

export function parseAudioQueuePosition(
  raw: string | null
): AudioQueuePosition | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const { chapterId, verseId } = parsed as Record<string, unknown>;
    if (
      typeof chapterId !== "number" ||
      !Number.isInteger(chapterId) ||
      chapterId < 1 ||
      chapterId > 18
    ) {
      return null;
    }
    if (typeof verseId !== "string" || !VERSE_ID.test(verseId)) return null;
    if (!verseId.startsWith(`${chapterId}-`)) return null;
    return { chapterId, verseId };
  } catch {
    return null;
  }
}

export function serializeAudioQueuePosition(
  position: AudioQueuePosition
): string {
  return JSON.stringify(position);
}

/**
 * Turn a chapter's traditional verse sequence into playable queue entries.
 * Combined verses are expanded by `getAudioFile`; entries without audio are
 * omitted rather than silently showing a dead play button.
 */
export function buildPlayableQueue(
  chapterId: number,
  sequence: string[],
  hasAudio: (verseNumber: string) => boolean
): string[] {
  const queue: string[] = [];
  const seen = new Set<string>();
  for (const verseNumber of sequence) {
    if (!verseNumber || !hasAudio(verseNumber)) continue;
    const verseId = `${chapterId}-${verseNumber}`;
    if (seen.has(verseId)) continue;
    seen.add(verseId);
    queue.push(verseId);
  }
  return queue;
}

export function getNextQueueIndex(
  currentIndex: number,
  length: number
): number | null {
  const next = currentIndex + 1;
  return next >= 0 && next < length ? next : null;
}

export function getPreviousQueueIndex(currentIndex: number): number {
  return Math.max(0, currentIndex - 1);
}

export function formatAudioClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
