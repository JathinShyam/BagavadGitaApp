import { ALL_VERSES } from "@/data/verses/verse-catalog";
import { graphemePrefix, splitFirstGrapheme } from "@/lib/grapheme";

const INDIC_MARK =
  /[\u0300-\u036f\u0900-\u0903\u093a-\u094f\u0951-\u0957\u0962-\u0963\u0b82\u0bbe-\u0bcd\u0bd7\u0c00-\u0c04\u0c3e-\u0c56\u0c62-\u0c63]/;

describe("splitFirstGrapheme", () => {
  it("keeps Telugu matras with the first letter", () => {
    expect(splitFirstGrapheme("వారి పక్షాన")).toEqual({
      first: "వా",
      rest: "రి పక్షాన",
    });
  });

  it("keeps Devanagari and Tamil marks attached", () => {
    expect(splitFirstGrapheme("यहाँ इस")).toEqual({
      first: "य",
      rest: "हाँ इस",
    });
    expect(splitFirstGrapheme("இது ஒரு")).toEqual({
      first: "இ",
      rest: "து ஒரு",
    });
  });

  it("keeps consonant conjuncts intact for the drop cap", () => {
    expect(splitFirstGrapheme("క్షమించండి")).toEqual({
      first: "క్ష",
      rest: "మించండి",
    });
  });

  it("splits plain Latin text normally", () => {
    expect(splitFirstGrapheme("Behold")).toEqual({
      first: "B",
      rest: "ehold",
    });
  });

  it("splits every verse meaning without orphaning a combining mark", () => {
    let checked = 0;
    for (const verse of ALL_VERSES) {
      for (const lang of ["en", "te", "hi", "ta"] as const) {
        const meaning = verse.content[lang]?.meaning?.trim();
        if (!meaning) continue;
        checked += 1;
        const { first, rest } = splitFirstGrapheme(meaning);
        expect(first).not.toBe("");
        expect(first + rest).toBe(meaning);
        if (rest) {
          expect(INDIC_MARK.test(rest[0])).toBe(false);
        }
        // Never leave a trailing virama in the drop cap.
        expect(/[\u094d\u0bcd\u0c4d]$/.test(first)).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("keeps all verse data in precomposed Indic vowel signs", () => {
    const decomposed = [
      "\u0c46\u0c56", // Telugu ai decomposed
      "\u0bc6\u0bbe", // Tamil o decomposed
      "\u0bc7\u0bbe", // Tamil oo decomposed
      "\u0bc6\u0bd7", // Tamil au decomposed
    ];
    for (const verse of ALL_VERSES) {
      const strings: string[] = [];
      for (const locale of Object.values(verse.content)) {
        if (!locale) continue;
        if (locale.sloka) strings.push(locale.sloka);
        if (locale.meaning) strings.push(locale.meaning);
        if (locale.commentary) strings.push(locale.commentary);
        for (const wm of locale.word_meanings ?? []) {
          strings.push(wm.word, wm.meaning);
        }
      }
      for (const text of strings) {
        for (const pair of decomposed) {
          expect(text.includes(pair)).toBe(false);
        }
      }
    }
  });
});

describe("graphemePrefix", () => {
  it("never cuts through a Telugu matra", () => {
    expect(graphemePrefix("శక్తివంతమైన", 9)).toBe("శక్తివంత");
    expect(INDIC_MARK.test(graphemePrefix("శక్తివంతమైన", 8).slice(-1))).toBe(
      false
    );
  });

  it("never leaves a dangling virama", () => {
    expect(graphemePrefix("క్షమించండి", 3)).toBe("క్ష");
    expect(graphemePrefix("క్షమించండి", 2)).toBe("");
    expect(/[\u094d\u0bcd\u0c4d]$/.test(graphemePrefix("कर्म", 2))).toBe(false);
  });
});
