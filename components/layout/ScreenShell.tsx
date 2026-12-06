import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused } from "expo-router";

import { useAppTheme } from "@/hooks/useAppTheme";
import { TopBar } from "@/components/layout/TopBar";

/**
 * Shared manuscript page: top bar, vertical folio rules, content, and the
 * floating ratha dock. Screens own their scroll view so lists and forms can
 * use the right primitive.
 */
export function ScreenShell({ children }: { children: ReactNode }) {
  const { colors, isGlass } = useAppTheme();
  const focused = useIsFocused();

  return (
    <SafeAreaView
      pointerEvents={focused ? "auto" : "none"}
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      {isGlass ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={["#FCF7ED", "#F1E8D8", "#EDE1CF"]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(255,205,140,0.70)",
              "rgba(255,205,140,0)",
              "rgba(255,205,140,0)",
            ]}
            locations={[0, 0.55, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.92, y: 0.92 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(160,210,205,0)",
              "rgba(160,210,205,0.52)",
              "rgba(160,210,205,0)",
            ]}
            locations={[0, 0.38, 1]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.15, y: 0.95 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(230,170,160,0)", "rgba(230,170,160,0.46)"]}
            locations={[0.35, 1]}
            start={{ x: 0.5, y: 0.3 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : null}

      <View
        pointerEvents="none"
        style={[
          styles.folioRules,
          { borderColor: colors.outline + "47" },
        ]}
      />

      <TopBar />
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  folioRules: {
    position: "absolute",
    left: 10,
    right: 10,
    top: 0,
    bottom: 0,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    zIndex: 0,
  },
  content: {
    flex: 1,
    zIndex: 1,
  },
});

export const SCREEN_BOTTOM_PADDING = 78;

export default ScreenShell;
