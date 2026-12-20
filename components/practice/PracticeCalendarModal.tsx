import React, { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  GestureDetector,
  GestureHandlerRootView,
  ScrollView,
  usePanGesture,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { haptics } from "@/lib/haptics";
import { Text } from "@/components/ui/AppText";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useTranslation } from "@/hooks/useTranslation";
import { PressableScale } from "@/components/ui/PressableScale";
import { StreakPanel } from "@/components/practice/StreakPanel";
import { Scrim } from "@/theme/design-tokens";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { GlassGradientBackdrop } from "@/components/ui/GlassGradientBackdrop";

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function PracticeCalendarModal({ visible, onClose }: Props) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [scrollHeight, setScrollHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const translateY = useSharedValue(900);
  const backdropOpacity = useSharedValue(0);
  const sheetHeight = useSharedValue(0);
  const dragDistance = useSharedValue(0);
  const dragVelocity = useSharedValue(0);
  const dragging = useSharedValue(0);
  const closingRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    closingRef.current = false;
    dragDistance.set(0);
    dragVelocity.set(0);
    dragging.set(0);
    const openTarget = Math.max(sheetHeight.get(), 620);
    if (reducedMotion) {
      translateY.set(0);
      backdropOpacity.set(1);
      return;
    }
    translateY.set(openTarget);
    backdropOpacity.set(0);
    translateY.set(withTiming(0, { duration: 260 }));
    backdropOpacity.set(withTiming(1, { duration: 200 }));
  }, [
    visible,
    reducedMotion,
    sheetHeight,
    translateY,
    backdropOpacity,
    dragDistance,
    dragVelocity,
    dragging,
  ]);

  const closeSheet = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    const duration = reducedMotion ? 0 : 220;
    const target = Math.max(sheetHeight.get(), 620) + 48;
    backdropOpacity.set(withTiming(0, { duration }));
    translateY.set(
      withTiming(target, { duration }, (finished) => {
        if (finished) scheduleOnRN(onClose);
      })
    );
  };

  const settleSheet = () => {
    "worklet";
    if (!dragging.get()) return;
    dragging.set(0);
    const y = dragDistance.get();
    const vy = dragVelocity.get();
    if (y > 110 || vy > 900) {
      scheduleOnRN(closeSheet);
    } else {
      translateY.set(
        reducedMotion
          ? 0
          : withSpring(0, { damping: 20, stiffness: 230, mass: 1 })
      );
    }
  };

  const dismissPan = usePanGesture({
    activeOffsetY: [-10000, 8],
    failOffsetX: [-48, 48],
    shouldCancelWhenOutside: false,
    onActivate: () => {
      "worklet";
      dragging.set(1);
    },
    onUpdate: (event) => {
      "worklet";
      if (!dragging.get()) return;
      const y = Math.max(0, event.translationY);
      dragDistance.set(y);
      dragVelocity.set(event.velocityY);
      translateY.set(y);
    },
    onDeactivate: () => {
      "worklet";
      settleSheet();
    },
    onFinalize: () => {
      "worklet";
      settleSheet();
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.get() }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={closeSheet}
    >
      <GestureHandlerRootView style={styles.backdrop}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.backdropTint,
            backdropStyle,
          ]}
        />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={closeSheet}
          accessibilityLabel={t("common.close")}
        />
        <GestureDetector gesture={dismissPan}>
          <Animated.View
            onLayout={(event) =>
              sheetHeight.set(event.nativeEvent.layout.height)
            }
            style={[
              styles.sheet,
              {
                backgroundColor: colors.background,
                borderColor: colors.outline + "26",
              },
              sheetStyle,
            ]}
          >
            <GlassGradientBackdrop />

            <View style={styles.sheetTop}>
              <View style={[styles.handle, { backgroundColor: colors.outline + "40" }]} />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces={false}
              overScrollMode="never"
              scrollEnabled={contentHeight > scrollHeight + 1}
              onLayout={(event) =>
                setScrollHeight(event.nativeEvent.layout.height)
              }
              simultaneousWith={dismissPan}
              style={styles.scroll}
              contentContainerStyle={styles.content}
            >
              <View
                onLayout={(event) =>
                  setContentHeight(event.nativeEvent.layout.height)
                }
              >
                <StreakPanel />
              </View>
            </ScrollView>

            <PressableScale
              onPress={() => {
                haptics.light();
                closeSheet();
              }}
              style={[
                styles.continueButton,
                {
                  backgroundColor: colors.brandText,
                  marginBottom: Math.max(insets.bottom, 10),
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t("common.continue")}
            >
              <Text
                style={[styles.continueText, { color: colors.onPrimary }]}
              >
                {t("common.continue")}
              </Text>
            </PressableScale>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdropTint: {
    backgroundColor: Scrim.default,
  },
  sheet: {
    flexShrink: 1,
    maxHeight: "94%",
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: "hidden",
  },
  sheetTop: {
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 42,
    height: 4,
    borderRadius: 999,
  },
  scroll: {
    flexShrink: 1,
  },
  content: {
    alignItems: "stretch",
    paddingBottom: 4,
  },
  continueButton: {
    marginHorizontal: 22,
    marginTop: 4,
    minHeight: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  continueText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
  },
});

export default PracticeCalendarModal;
