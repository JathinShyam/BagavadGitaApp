import { useCallback, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";

import { STORAGE_KEYS } from "@/constants/storage-keys";

export type VerseNavMode = "horizontal" | "vertical";

/**
 * How the reader advances between verses. Horizontal is the Direction 04
 * default (swipe left/right); vertical keeps vertical scrolling primary and
 * disables the sideways swipe so a long commentary can be read without
 * accidental navigation.
 */
export function useVerseNavMode() {
  const [mode, setModeState] = useState<VerseNavMode>("horizontal");

  useFocusEffect(
    useCallback(() => {
      let active = true;
      AsyncStorage.getItem(STORAGE_KEYS.VERSE_NAV_MODE)
        .then((saved) => {
          if (active && (saved === "horizontal" || saved === "vertical")) {
            setModeState(saved);
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [])
  );

  const setMode = useCallback((next: VerseNavMode) => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEYS.VERSE_NAV_MODE, next).catch(() => {});
  }, []);

  return { mode, setMode };
}

export default useVerseNavMode;
