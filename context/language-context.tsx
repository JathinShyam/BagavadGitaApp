import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "@/constants/storage-keys";
import {
  DEFAULT_CONTENT_LANGUAGE,
  getLanguageOption,
  isContentLanguage,
  type ContentLanguage,
  type ContentLanguageOption,
} from "@/constants/languages";

interface LanguageContextType {
  /** Scripture body language (sloka, meaning, commentary, chapter/topic names). */
  language: ContentLanguage;
  languageOption: ContentLanguageOption;
  /** App chrome / headings language (tabs, buttons, section titles). */
  uiLanguage: ContentLanguage;
  setLanguage: (language: ContentLanguage) => Promise<void>;
  setUiLanguage: (language: ContentLanguage) => Promise<void>;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function useContentLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useContentLanguage must be used within a LanguageProvider");
  }
  return context;
}

export function useUiLanguage() {
  return useContentLanguage().uiLanguage;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<ContentLanguage>(DEFAULT_CONTENT_LANGUAGE);
  const [uiLanguage, setUiLanguageState] = useState<ContentLanguage>(DEFAULT_CONTENT_LANGUAGE);

  useEffect(() => {
    const load = async () => {
      try {
        const [savedContent, savedUi] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.CONTENT_LANGUAGE),
          AsyncStorage.getItem(STORAGE_KEYS.UI_LANGUAGE),
        ]);

        const content = isContentLanguage(savedContent)
          ? savedContent
          : DEFAULT_CONTENT_LANGUAGE;
        setLanguageState(content);

        if (isContentLanguage(savedUi)) {
          setUiLanguageState(savedUi);
        } else {
          // One-time migration: existing installs keep the same language for
          // both axes until the reader separates them in Settings.
          setUiLanguageState(content);
          AsyncStorage.setItem(STORAGE_KEYS.UI_LANGUAGE, content).catch(() => {});
        }
      } catch (error) {
        console.error("Error loading languages:", error);
      }
    };
    load();
  }, []);

  const setLanguage = async (next: ContentLanguage) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.CONTENT_LANGUAGE, next);
      setLanguageState(next);
    } catch (error) {
      console.error("Error saving content language:", error);
    }
  };

  const setUiLanguage = async (next: ContentLanguage) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.UI_LANGUAGE, next);
      setUiLanguageState(next);
    } catch (error) {
      console.error("Error saving UI language:", error);
    }
  };

  const value = useMemo(
    () => ({
      language,
      languageOption: getLanguageOption(language),
      uiLanguage,
      setLanguage,
      setUiLanguage,
    }),
    [language, uiLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export default LanguageContext;
