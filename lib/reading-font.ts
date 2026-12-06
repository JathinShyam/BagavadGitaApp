import { Platform } from "react-native";

import type { ContentLanguage } from "@/constants/languages";

/**
 * Reading prose (meaning, commentary, chapter descriptions): Literata for
 * Latin, platform serif for Indic scripts so conjuncts and matras shape
 * correctly.
 */
export function getReadingFont(language: ContentLanguage): string {
  if (language === "en") return "Literata_400Regular";
  return (
    Platform.select({
      ios: "Georgia",
      android: "serif",
      default: "serif",
    }) ?? "serif"
  );
}
