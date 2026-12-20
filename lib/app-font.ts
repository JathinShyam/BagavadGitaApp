import type { TextStyle } from "react-native";

export const LITERATA_FAMILY = {
  regular: "Literata_400Regular",
  medium: "Literata_500Medium",
  semi: "Literata_600SemiBold",
  bold: "Literata_700Bold",
  regularItalic: "Literata_400Regular_Italic",
} as const;

/** Telugu, Devanagari and Tamil ranges — Literata has no Indic glyphs. */
const INDIC_SCRIPT = /[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F]/;

export function hasIndicScript(text: string): boolean {
  return INDIC_SCRIPT.test(text);
}

/**
 * One typeface across the app: Literata for Latin/English text. Indic scripts
 * use the platform's default system font (Noto Sans Telugu/Devanagari/Tamil on
 * Android, system Indic fallback on iOS) for reliable glyph coverage and
 * shaping — never force a Latin-only or serif family that can drop glyphs.
 */
export function fontFamilyFor(
  weight: TextStyle["fontWeight"],
  italic: boolean,
  indic: boolean
): string | undefined {
  if (indic) return undefined;
  if (italic) return LITERATA_FAMILY.regularItalic;
  switch (weight) {
    case "600":
    case "semibold":
      return LITERATA_FAMILY.semi;
    case "500":
    case "medium":
      return LITERATA_FAMILY.medium;
    case "700":
    case "800":
    case "900":
    case "bold":
      return LITERATA_FAMILY.bold;
    default:
      return LITERATA_FAMILY.regular;
  }
}

export function getInputFont(
  language: "en" | "te" | "hi" | "ta",
  text = ""
): string | undefined {
  if (language === "en" && !hasIndicScript(text)) {
    return LITERATA_FAMILY.regular;
  }
  return undefined;
}
