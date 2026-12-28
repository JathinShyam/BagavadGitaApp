import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/AppText";
import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";

type Props = {
  message: string;
  actionLabel: string;
  onAction: () => void;
  bottomInset: number;
};

/**
 * Instagram-style compact confirmation bar: appears at the bottom after a
 * verse is saved, with a one-tap Unsave action.
 */
export function SavedToast({
  message,
  actionLabel,
  onAction,
  bottomInset,
}: Props) {
  const { isDark } = useAppTheme();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [anim]);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: bottomInset + 18 }]}
    >
      <Animated.View
        style={[
          styles.toast,
          {
            backgroundColor: isDark
              ? "rgba(28, 26, 22, 0.97)"
              : "rgba(38, 31, 19, 0.96)",
            borderColor: isDark
              ? "rgba(230, 183, 74, 0.42)"
              : "rgba(230, 183, 74, 0.55)",
            opacity: anim,
            transform: [{ translateY }],
          },
        ]}
      >
        <Text style={styles.message}>{message}</Text>
        <PressableScale
          onPress={onAction}
          style={styles.action}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text
            style={[
              styles.actionText,
              { color: isDark ? "#E6B74A" : "#F2D48A" },
            ]}
          >
            {actionLabel}
          </Text>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 50,
  },
  toast: {
    maxWidth: "92%",
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 16,
    paddingRight: 6,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 10,
  },
  message: {
    color: "#FFF8E7",
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: "600",
    flexShrink: 1,
  },
  action: {
    minHeight: 36,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: "700",
  },
});

export default SavedToast;
