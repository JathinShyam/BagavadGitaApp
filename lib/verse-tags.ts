/**
 * Editorial topic tags used by the Direction 04 folio header.
 * These are presentation labels, never scripture text; unknown verses fall
 * back to the chapter name in the reader.
 */
const VERSE_TAGS: Record<string, string> = {
  "2-47": "Duty & Detachment",
  "2-48": "Equanimity",
  "2-56": "Steady Wisdom",
  "2-62": "For Anger",
  "2-66": "Seeking Peace",
  "6-5": "Uncontrolled Mind",
  "12-13-14": "Forgiveness & Compassion",
  "18-66": "Refuge & Hope",
};

export function getVerseTag(verseId: string): string | null {
  return VERSE_TAGS[verseId] ?? null;
}
