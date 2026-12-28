import React, { createContext, useContext, useState, useEffect } from "react";
import { AccessibilityInfo, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "@/constants/storage-keys";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const VALID_THEMES: ThemeMode[] = ["light", "dark", "system"];

export function isThemeMode(value: string | null | undefined): value is ThemeMode {
  return !!value && (VALID_THEMES as string[]).includes(value);
}

interface ThemeContextType {
  theme: ThemeMode;
  /** Concrete theme used for colours (system resolved to light/dark). */
  resolvedTheme: ResolvedTheme;
  /** Solid surfaces instead of blur (manual override or system setting). */
  reduceTransparency: boolean;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  setReduceTransparency: (value: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

interface ThemeProviderProps {
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  // New installs follow the OS. Existing light/dark/legacy glass preferences are preserved.
  const [theme, setThemeState] = useState<ThemeMode>("system");
  const [reduceTransparency, setReduceTransparencyState] = useState(false);
  const systemScheme = useColorScheme();

  const resolvedTheme: ResolvedTheme =
    theme === "system" ? (systemScheme === "dark" ? "dark" : "light") : theme;

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(STORAGE_KEYS.THEME);
        if (savedTheme === "glass") {
          // The glass theme is now the light theme.
          setThemeState("light");
          AsyncStorage.setItem(STORAGE_KEYS.THEME, "light").catch(() => {});
        } else if (isThemeMode(savedTheme)) {
          setThemeState(savedTheme);
        }
      } catch (error) {
        console.error("Error loading theme:", error);
      }

      try {
        const savedTransparency = await AsyncStorage.getItem(
          STORAGE_KEYS.REDUCE_TRANSPARENCY
        );
        if (savedTransparency === "true" || savedTransparency === "false") {
          setReduceTransparencyState(savedTransparency === "true");
        } else {
          const systemReduce = await AccessibilityInfo.isReduceTransparencyEnabled?.();
          if (typeof systemReduce === "boolean") {
            setReduceTransparencyState(systemReduce);
          }
        }
      } catch {
        // Accessibility API unavailable; keep solid fallback off.
      }
    };

    loadTheme();
  }, []);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    AsyncStorage.setItem(STORAGE_KEYS.THEME, newTheme).catch((error) => {
      console.error("Error saving theme:", error);
    });
  };

  const setReduceTransparency = (value: boolean) => {
    setReduceTransparencyState(value);
    AsyncStorage.setItem(
      STORAGE_KEYS.REDUCE_TRANSPARENCY,
      value ? "true" : "false"
    ).catch((error) => {
      console.error("Error saving transparency preference:", error);
    });
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const value = {
    theme,
    resolvedTheme,
    reduceTransparency,
    toggleTheme,
    setTheme,
    setReduceTransparency,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

// Default export to fix the warning
export default ThemeContext;
