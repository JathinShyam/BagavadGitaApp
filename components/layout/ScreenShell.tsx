import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused } from "expo-router";

import { useAppTheme } from "@/hooks/useAppTheme";
import { TopBar } from "@/components/layout/TopBar";
import { GlassGradientBackdrop } from "@/components/ui/GlassGradientBackdrop";

/**
 * Shared manuscript page: optional brand top bar, vertical folio rules, and
 * content. Root tab screens keep the brand bar; pushed folio screens use a
 * compact header of their own. Screens own their scroll view.
 */
export function ScreenShell({
  children,
  showTopBar = true,
}: {
  children: ReactNode;
  showTopBar?: boolean;
}) {
  const { colors } = useAppTheme();
  const focused = useIsFocused();

  return (
    <SafeAreaView
      pointerEvents={focused ? "auto" : "none"}
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={["top"]}
    >
      <GlassGradientBackdrop />

      {showTopBar ? <TopBar /> : null}
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    zIndex: 1,
  },
});

/** Stack screens: add the device bottom inset on top of this. */
export const SCREEN_BOTTOM_PADDING = 28;
/** Tab screens: native tabs supply the bottom inset automatically. */
export const TAB_SCREEN_BOTTOM_PADDING = 92;

export default ScreenShell;
