/**
 * Shared verse-coverage helpers. Combined catalog entries such as
 * "13-8-12" cover five verses, so progress must count verses rather than
 * catalog rows.
 */
export function getCoveredVerseCount(
  chapterId: number,
  verseKeys: string[],
  chapterTotal: number
): number {
  const covered = new Set<number>();
  const prefix = `${chapterId}-`;

  for (const key of verseKeys) {
    if (!key.startsWith(prefix)) continue;
    const suffix = key.slice(prefix.length);
    if (!suffix) continue;
    const parts = suffix
      .split("-")
      .map((value) => Number(value))
      .filter(Number.isFinite);
    if (parts.length === 0) continue;

    if (parts.length === 1) {
      const number = parts[0];
      if (number >= 1 && number <= chapterTotal) covered.add(number);
      continue;
    }

    const start = Math.min(parts[0], parts[parts.length - 1]);
    const end = Math.max(parts[0], parts[parts.length - 1]);
    for (let number = start; number <= end; number++) {
      if (number >= 1 && number <= chapterTotal) covered.add(number);
    }
  }

  return covered.size;
}

export function countVersesInEntry(verseNumber: string): number {
  const combined = verseNumber.match(/^(\d+)-(\d+)$/);
  if (!combined) return 1;
  return Math.max(1, Number(combined[2]) - Number(combined[1]) + 1);
}
