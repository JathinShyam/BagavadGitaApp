import { Platform } from "react-native";

import type { ContentLanguage } from "@/constants/languages";

type Weight = "regular" | "semi" | "bold";

const PLAYFAIR: Record<Weight, string> = {
  regular: "PlayfairDisplay_400Regular",
  semi: "PlayfairDisplay_600SemiBold",
  bold: "PlayfairDisplay_700Bold",
};

/**
 * Playfair has no Indic glyphs. Localized display titles must fall back to the
 * platform serif so Telugu/Hindi/Tamil headings render with real shaping.
 */
export function getDisplayFont(
  language: ContentLanguage,
  weight: Weight = "bold"
): string {
  if (language === "en") return PLAYFAIR[weight];
  return (
    Platform.select({
      ios: "Georgia",
      android: "serif",
      default: "serif",
    }) ?? "serif"
  );
}
