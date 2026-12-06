import { useMemo } from "react";

import { useContentLanguage } from "@/context/language-context";
import type { ContentLanguage } from "@/constants/languages";
import { createTranslator, type Translator } from "@/lib/i18n";

/**
 * UI translator bound to the reader's headings/app language.
 * `t("home.today")` / `t("common.chapterVerseN", { chapter: 2, verse: 47 })`.
 *
 * `language` is the UI language for backwards compatibility; scripture
 * content must use `useContentLanguage().language` or `contentLanguage` here.
 */
export function useTranslation(): {
  t: Translator;
  language: ContentLanguage;
  contentLanguage: ContentLanguage;
} {
  const { language: contentLanguage, uiLanguage } = useContentLanguage();
  const t = useMemo(() => createTranslator(uiLanguage), [uiLanguage]);
  return { t, language: uiLanguage, contentLanguage };
}
