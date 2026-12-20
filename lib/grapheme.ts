/**
 * Splits the first user-perceived character from a string without cutting
 * through Indic combining marks, matras or consonant conjuncts.
 *
 * Plain `.slice(0, 1)` takes only the base code unit, leaving a Telugu/Hindi/
 * Tamil matra at the start of the remainder where it renders as a broken
 * dotted-circle glyph.
 */

function isCombiningMark(codePoint: number): boolean {
  return (
    // Latin combining diacritics
    (codePoint >= 0x0300 && codePoint <= 0x036f) ||
    // Devanagari
    (codePoint >= 0x0900 && codePoint <= 0x0903) ||
    (codePoint >= 0x093a && codePoint <= 0x094f) ||
    (codePoint >= 0x0951 && codePoint <= 0x0957) ||
    (codePoint >= 0x0962 && codePoint <= 0x0963) ||
    // Tamil
    codePoint === 0x0b82 ||
    (codePoint >= 0x0bbe && codePoint <= 0x0bcd) ||
    codePoint === 0x0bd7 ||
    // Telugu
    (codePoint >= 0x0c00 && codePoint <= 0x0c04) ||
    (codePoint >= 0x0c3e && codePoint <= 0x0c56) ||
    (codePoint >= 0x0c62 && codePoint <= 0x0c63) ||
    // Joiners / variation selectors
    codePoint === 0x200c ||
    codePoint === 0x200d ||
    (codePoint >= 0xfe00 && codePoint <= 0xfe0f)
  );
}

function isVirama(codePoint: number): boolean {
  return codePoint === 0x094d || codePoint === 0x0bcd || codePoint === 0x0c4d;
}

export function splitFirstGrapheme(text: string): {
  first: string;
  rest: string;
} {
  if (!text) return { first: "", rest: "" };
  const chars = Array.from(text);
  let end = 1;
  let joinNextConsonant = false;

  while (end < chars.length) {
    const cp = chars[end].codePointAt(0) ?? 0;
    if (joinNextConsonant) {
      joinNextConsonant = false;
      end += 1;
      continue;
    }
    if (isCombiningMark(cp)) {
      if (isVirama(cp)) joinNextConsonant = true;
      end += 1;
      continue;
    }
    break;
  }

  return {
    first: chars.slice(0, end).join(""),
    rest: chars.slice(end).join(""),
  };
}

/**
 * Longest prefix of `text` that fits `maxCodeUnits` without splitting a
 * grapheme cluster. `Intl.Segmenter` is used where the runtime has it (Node,
 * current Hermes on iOS/Android); the fallback guards surrogate pairs and
 * Indic combining marks so a truncation can never orphan one.
 */
export function graphemePrefix(text: string, maxCodeUnits: number): string {
  if (maxCodeUnits <= 0) return "";

  type SegmenterCtor = new (
    locales?: string | string[],
    options?: { granularity: "grapheme" }
  ) => { segment(input: string): Iterable<{ segment: string }> };

  const Segmenter = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
  if (typeof Segmenter === "function") {
    try {
      let out = "";
      for (const part of new Segmenter(undefined, { granularity: "grapheme" }).segment(text)) {
        if (out.length + part.segment.length > maxCodeUnits) break;
        out += part.segment;
      }
      return out;
    } catch {
      // A stub/partial Intl implementation: use the manual guard below.
    }
  }

  let end = Math.min(maxCodeUnits, text.length);
  // Don't start on a low surrogate (split an emoji or astral character).
  if (end < text.length && /[\uDC00-\uDFFF]/.test(text[end])) end -= 1;
  // Back off while the boundary lands on a mark, joiner or variation selector.
  while (end > 0 && isCombiningMark(text.codePointAt(end) ?? 0)) {
    end -= 1;
  }
  // A cut that ends with a virama or ZWJ is dangling; drop it too.
  while (end > 0) {
    const prev = text.codePointAt(end - 1) ?? 0;
    if (isVirama(prev) || prev === 0x200d) {
      end -= 1;
    } else {
      break;
    }
  }
  return text.slice(0, end);
}
