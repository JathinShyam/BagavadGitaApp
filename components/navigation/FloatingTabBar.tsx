import { useEffect, useRef, useState } from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { PressableScale } from "@/components/ui/PressableScale";
import { useAudioQueue } from "@/context/audio-queue-context";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { ROUTES } from "@/constants/routes";
import { GlassTokens, Radius } from "@/theme/design-tokens";

const NAV = [
  {
    key: "home",
    route: ROUTES.home,
    label: "tab.home" as const,
    icon: "home-outline" as const,
    iconActive: "home" as const,
  },
  {
    key: "explore",
    route: ROUTES.explore,
    label: "tab.explore" as const,
    icon: "compass-outline" as const,
    iconActive: "compass" as const,
  },
  {
    key: "saved",
    route: ROUTES.saved,
    label: "tab.saved" as const,
    icon: "bookmark-outline" as const,
    iconActive: "bookmark" as const,
  },
] as const;

const TAB_COUNT = 3;
const TAB_HEIGHT = 54;
const PILL_INSET = 4;
const PILL_TOP = 5;
const PILL_HEIGHT = TAB_HEIGHT - PILL_TOP * 2;
const SPRING_CONFIG = { damping: 18, stiffness: 240, mass: 1 };

/**
 * iOS 26-style Liquid Glass dock: capsule floating 16px above the bottom safe
 * area with a softly glowing active pill for Home / Explore / Saved.
 *
 * Tap a tab to select it, or press and drag across the bar like the iOS tab
 * bar scrubber: the glowing pill tracks the finger continuously, switches
 * tabs as it crosses each button, ticks with selection haptics, then settles
 * with spring physics on release.
 */
export function FloatingTabBar() {
  const { colors, isGlass, isDark, reduceTransparency } = useAppTheme();
  const { t } = useTranslation();
  const { stop } = useAudioQueue();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [barWidth, setBarWidth] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const pillX = useSharedValue(0);
  const barWidthSV = useSharedValue(0);
  const tabWidthSV = useSharedValue(0);
  const draggingSV = useSharedValue(0);
  const selectedIndexSV = useSharedValue(0);
  const scrubIndexSV = useSharedValue(0);
  const readyRef = useRef(false);
  const activeIndexRef = useRef(0);
  const suppressPressRef = useRef(false);
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isTabRoute =
    pathname === "/" ||
    pathname === "/index" ||
    pathname === "/(main)" ||
    pathname.startsWith("/explore") ||
    pathname.startsWith("/saved");

  const selectedKey: "home" | "explore" | "saved" = pathname.startsWith("/explore")
    ? "explore"
    : pathname.startsWith("/saved")
      ? "saved"
      : "home";
  const selectedIndex = NAV.findIndex((item) => item.key === selectedKey);
  activeIndexRef.current = selectedIndex;

  const tabWidth = barWidth > 0 ? (barWidth - PILL_INSET * 2) / TAB_COUNT : 0;

  useEffect(() => {
    selectedIndexSV.set(selectedIndex);
    scrubIndexSV.set(selectedIndex);
    if (!barWidth) return;
    const target = selectedIndex * tabWidth;
    if (!readyRef.current || reducedMotion) {
      pillX.set(target);
      readyRef.current = true;
    } else if (!draggingSV.get()) {
      pillX.set(withSpring(target, SPRING_CONFIG));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barWidth, selectedIndex, reducedMotion]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.get() }],
  }));

  const releasePressSuppressionSoon = () => {
    if (suppressTimerRef.current) clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = setTimeout(() => {
      suppressTimerRef.current = null;
      suppressPressRef.current = false;
    }, 140);
  };

  const markScrubActive = () => {
    suppressPressRef.current = true;
    if (suppressTimerRef.current) {
      clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = null;
    }
  };

  const finishScrub = () => {
    releasePressSuppressionSoon();
  };

  const handleScrubTab = (index: number) => {
    markScrubActive();
    if (index === activeIndexRef.current) return;
    const item = NAV[index];
    if (!item) return;
    activeIndexRef.current = index;
    haptics.selection();
    stop();
    router.navigate(item.route as never);
  };

  const movePillToFinger = (fingerX: number, barWidthValue: number, tabWidthValue: number) => {
    "worklet";
    const clampedX = Math.min(
      Math.max(fingerX, PILL_INSET),
      barWidthValue - PILL_INSET
    );
    const rawIndex = Math.floor((clampedX - PILL_INSET) / tabWidthValue);
    const index = Math.min(TAB_COUNT - 1, Math.max(0, rawIndex));
    const left = Math.min(
      Math.max(clampedX - tabWidthValue / 2, PILL_INSET),
      barWidthValue - PILL_INSET - tabWidthValue
    );
    pillX.set(left - PILL_INSET);
    if (scrubIndexSV.get() !== index) {
      scrubIndexSV.set(index);
      selectedIndexSV.set(index);
      scheduleOnRN(handleScrubTab, index);
    }
  };

  const panGesture = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-22, 22],
    shouldCancelWhenOutside: false,
    onActivate: (event) => {
      "worklet";
      const w = barWidthSV.get();
      const tw = tabWidthSV.get();
      if (!w || !tw) return;
      draggingSV.set(1);
      scheduleOnRN(markScrubActive);
      const current = selectedIndexSV.get();
      scrubIndexSV.set(current);
      movePillToFinger(event.x, w, tw);
    },
    onUpdate: (event) => {
      "worklet";
      const w = barWidthSV.get();
      const tw = tabWidthSV.get();
      if (!w || !tw || !draggingSV.get()) return;
      movePillToFinger(event.x, w, tw);
    },
    onDeactivate: () => {
      "worklet";
      if (!draggingSV.get()) return;
      draggingSV.set(0);
      scheduleOnRN(finishScrub);
      const tw = tabWidthSV.get();
      if (!tw) return;
      const index = scrubIndexSV.get();
      if (reducedMotion) {
        pillX.set(index * tw);
      } else {
        pillX.set(withSpring(index * tw, SPRING_CONFIG));
      }
    },
    onFinalize: () => {
      "worklet";
      if (draggingSV.get()) {
        draggingSV.set(0);
        scheduleOnRN(finishScrub);
        const tw = tabWidthSV.get();
        if (tw) {
          const index = scrubIndexSV.get();
          pillX.set(withSpring(index * tw, SPRING_CONFIG));
        }
      }
    },
  });

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvent, () =>
      setKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (!isTabRoute || keyboardVisible) return null;

  const showBlur = !reduceTransparency && Platform.OS !== "android";
  const glassGradient: readonly [string, string] = isGlass
    ? [GlassTokens.surfaceStrong, GlassTokens.surface]
    : isDark
      ? ["rgba(38,40,45,0.62)", "rgba(16,17,21,0.64)"]
      : ["rgba(255,255,255,0.72)", "rgba(255,248,231,0.46)"];
  const glassBorder = isGlass
    ? GlassTokens.borderStrong
    : isDark
      ? "rgba(174,181,193,0.28)"
      : "rgba(255,255,255,0.78)";
  const specularColor = isDark
    ? "rgba(245,247,250,0.72)"
    : "rgba(255,255,255,0.95)";
  const dockShadow = isDark ? "#000000" : "#2B2214";
  const pillBorder = isGlass
    ? GlassTokens.borderStrong
    : isDark
      ? "rgba(174,181,193,0.30)"
      : "rgba(255,255,255,0.92)";
  const pillBorderShine = isDark
    ? "rgba(248,250,255,0.78)"
    : "rgba(255,255,255,1)";
  const pillBorderShade = isDark
    ? "rgba(174,181,193,0.20)"
    : "rgba(255,255,255,0.58)";

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dock, { bottom: insets.bottom + 12 }]}
    >
      <GestureDetector gesture={panGesture}>
        <View
          style={[
            styles.bar,
            {
              borderColor: glassBorder,
              backgroundColor: isGlass
                ? GlassTokens.surface
                : isDark
                  ? "rgba(16,17,20,0.68)"
                  : "rgba(255,255,255,0.62)",
              shadowColor: dockShadow,
            },
          ]}
          onLayout={(event) => {
            const w = event.nativeEvent.layout.width;
            const tw = w > 0 ? (w - PILL_INSET * 2) / TAB_COUNT : 0;
            setBarWidth(w);
            barWidthSV.set(w);
            tabWidthSV.set(tw);
          }}
        >
          {showBlur ? (
            <BlurView
              pointerEvents="none"
              intensity={58}
              tint={isDark ? "dark" : "light"}
              blurMethod="none"
              style={[StyleSheet.absoluteFill, { borderRadius: Radius.full }]}
            />
          ) : null}
          <LinearGradient
            pointerEvents="none"
            colors={glassGradient}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={[
              "rgba(255,255,255,0.18)",
              "rgba(255,255,255,0)",
              "rgba(255,255,255,0.07)",
            ]}
            locations={[0, 0.5, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[styles.specularTop, { backgroundColor: specularColor }]}
          />
          <View
            pointerEvents="none"
            style={[styles.rim, { borderColor: glassBorder }]}
          />

          {barWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.pillWrap, { width: tabWidth }, pillStyle]}
            >
              <View
                style={[
                  styles.activePill,
                  {
                    borderColor: pillBorder,
                    borderTopColor: pillBorderShine,
                    borderLeftColor: pillBorderShine,
                    borderBottomColor: pillBorderShade,
                  },
                ]}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={[
                    "rgba(255,255,255,0)",
                    pillBorderShine,
                    "rgba(255,255,255,0)",
                  ]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={styles.pillOutlineShine}
                />
              </View>
            </Animated.View>
          ) : null}

          <View style={styles.tabsRow}>
            {NAV.map((item) => {
              const selected = selectedKey === item.key;
              const ink = selected ? colors.brandText : colors.textMuted;
              return (
                <PressableScale
                  key={item.key}
                  onPress={() => {
                    if (suppressPressRef.current) return;
                    haptics.selection();
                    stop();
                    router.navigate(item.route as never);
                  }}
                  pressedScale={0.95}
                  style={styles.tab}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  aria-selected={selected}
                  accessibilityLabel={t(item.label)}
                >
                  <Ionicons
                    name={selected ? item.iconActive : item.icon}
                    size={20}
                    color={ink}
                    accessible={false}
                  />
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}
                    style={[styles.tabLabel, { color: ink }]}
                  >
                    {t(item.label)}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 25,
  },
  bar: {
    width: "74%",
    maxWidth: 320,
    minWidth: 240,
    height: TAB_HEIGHT,
    borderRadius: Radius.full,
    borderWidth: 1,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  specularTop: {
    position: "absolute",
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    borderRadius: 999,
    opacity: 0.7,
  },
  rim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderTopColor: "rgba(255,255,255,0.55)",
    opacity: 0.75,
  },
  pillWrap: {
    position: "absolute",
    left: PILL_INSET,
    top: PILL_TOP,
    height: PILL_HEIGHT,
    zIndex: 1,
  },
  activePill: {
    flex: 1,
    borderRadius: Radius.full,
    borderWidth: 1,
    overflow: "hidden",
  },
  pillOutlineShine: {
    position: "absolute",
    top: 0,
    left: 26,
    right: 26,
    height: 1,
    borderRadius: 999,
    opacity: 0.85,
  },
  tabsRow: {
    flex: 1,
    flexDirection: "row",
    paddingHorizontal: PILL_INSET,
    zIndex: 2,
  },
  tab: {
    flex: 1,
    height: TAB_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  tabLabel: {
    fontSize: 9.5,
    lineHeight: 12,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
});

export default FloatingTabBar;
