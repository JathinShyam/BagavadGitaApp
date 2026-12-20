type ChapterVerse = { verse_number: string };

/**
 * Choose where a chapter page should resume:
 * 1. first unread passage after the last-read passage
 * 2. first unread passage anywhere (reader re-read a later verse)
 * 3. the last-read passage when the chapter is complete
 * 4. the final passage
 */
export function pickTargetVerse<T extends ChapterVerse>(
  chapterId: number,
  verses: T[],
  lastVerseId: string | null,
  isVerseRead: (verseNumber: string) => boolean
): T | null {
  if (verses.length === 0) return null;
  const lastIndex = lastVerseId
    ? verses.findIndex(
        (verse) => `${chapterId}-${verse.verse_number}` === lastVerseId
      )
    : -1;

  for (let index = lastIndex + 1; index < verses.length; index++) {
    if (!isVerseRead(verses[index].verse_number)) return verses[index];
  }
  const firstUnread = verses.find(
    (verse) => !isVerseRead(verse.verse_number)
  );
  if (firstUnread) return firstUnread;
  if (lastIndex >= 0) return verses[lastIndex];
  return verses[verses.length - 1] ?? null;
}
