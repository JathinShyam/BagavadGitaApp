import { useEffect } from "react";
import { StyleSheet, View, Dimensions } from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useAppTheme } from "@/hooks/useAppTheme";
import { GlassGradientBackdrop } from "@/components/ui/GlassGradientBackdrop";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Duration, Spring } from "@/theme/motion";
import { getAppTitle } from "@/constants/languages";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { tracking } from "@/lib/i18n";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type Props = {
  onFinish: () => void;
};

/**
 * Branded cold-start intro shown once after native splash hides.
 * Motions: ring breathe → mark scale-in → title rise → soft exit.
 */
export function LaunchIntro({ onFinish }: Props) {
  const { colors, isDark } = useAppTheme();
  const { uiLanguage } = useContentLanguage();
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();

  const overlayOpacity = useSharedValue(1);
  const ringScale = useSharedValue(0.55);
  const ringOpacity = useSharedValue(0);
  const markScale = useSharedValue(0.4);
  const markOpacity = useSharedValue(0);
  const titleY = useSharedValue(18);
  const titleOpacity = useSharedValue(0);
  const subtitleOpacity = useSharedValue(0);
  const lineScale = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      // Static brand card: no ring breathe, no rise, no 1.7 s hold.
      ringOpacity.value = 1;
      ringScale.value = 1;
      markOpacity.value = 1;
      markScale.value = 1;
      titleOpacity.value = 1;
      titleY.value = 0;
      lineScale.value = 1;
      subtitleOpacity.value = 1;

      overlayOpacity.value = withDelay(
        600,
        withTiming(0, { duration: Duration.fast }, (finished) => {
          if (finished) scheduleOnRN(onFinish);
        })
      );
      return;
    }

    ringOpacity.value = withTiming(1, { duration: 300 });
    ringScale.value = withSequence(
      withTiming(1.08, { duration: 420, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 240, easing: Easing.inOut(Easing.quad) })
    );

    markOpacity.value = withDelay(100, withTiming(1, { duration: 260 }));
    markScale.value = withDelay(
      100,
      withSpring(1, Spring.bouncy)
    );

    titleOpacity.value = withDelay(240, withTiming(1, { duration: 280 }));
    titleY.value = withDelay(
      240,
      withSpring(0, Spring.gentle)
    );

    lineScale.value = withDelay(
      340,
      withTiming(1, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      })
    );

    subtitleOpacity.value = withDelay(400, withTiming(1, { duration: 260 }));

    const finish = () => onFinish();

    overlayOpacity.value = withDelay(
      620,
      withTiming(0, { duration: 280, easing: Easing.inOut(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(finish);
      })
    );
    // Shared values are stable references; the intro runs once per mode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onFinish, reducedMotion]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const markStyle = useAnimatedStyle(() => ({
    opacity: markOpacity.value,
    transform: [{ scale: markScale.value }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleY.value }],
  }));

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: lineScale.value }],
    opacity: titleOpacity.value,
  }));

  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.root,
        { backgroundColor: colors.background },
        overlayStyle,
      ]}
    >
      <GlassGradientBackdrop />
      {/* Soft ambient wash — barely above theme background */}
      <View
        style={[
          styles.orb,
          styles.orbTop,
          { backgroundColor: colors.primary + (isDark ? "0A" : "0C") },
        ]}
      />
      <View
        style={[
          styles.orb,
          styles.orbBottom,
          { backgroundColor: colors.primary + (isDark ? "08" : "0A") },
        ]}
      />

      <View style={styles.center}>
        <View style={styles.markStage}>
          <Animated.View
            style={[
              styles.ring,
              ringStyle,
              { borderColor: colors.primary + (isDark ? "44" : "55") },
            ]}
          />
          <Animated.View
            style={[
              styles.markWrap,
              markStyle,
              { backgroundColor: colors.primary + (isDark ? "18" : "1a") },
            ]}
          >
            <Ionicons name="book" size={42} color={colors.brandText} />
          </Animated.View>
        </View>

        <Animated.View style={[styles.titleBlock, titleStyle]}>
          <Text
            style={[
              styles.telugu,
              {
                color: colors.brandText,
                fontWeight: "700",
                // Latin-only tracking; Indic scripts need their conjuncts intact.
                letterSpacing: uiLanguage === "en" ? 0.5 : 0,
              },
            ]}
          >
            {getAppTitle(uiLanguage)}
          </Text>
          <Animated.View
            style={[styles.rule, lineStyle, { backgroundColor: colors.primary }]}
          />
        </Animated.View>

        <Animated.View style={subtitleStyle}>
          <Text
            style={[
              styles.english,
              { color: colors.textMuted, letterSpacing: tracking(uiLanguage, 2) },
            ]}
          >
            {t("launchIntro.subtitle")}
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    zIndex: 1000,
    elevation: 1000,
    justifyContent: "center",
    alignItems: "center",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  markStage: {
    width: 148,
    height: 148,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },
  ring: {
    position: "absolute",
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: StyleSheet.hairlineWidth,
  },
  markWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  titleBlock: {
    alignItems: "center",
    marginBottom: 12,
  },
  telugu: {
    fontSize: 36,
  },
  rule: {
    width: SCREEN_WIDTH * 0.28,
    height: 1,
    marginTop: 14,
    borderRadius: 1,
    transformOrigin: "left",
  },
  english: {
    fontSize: 14,
    textTransform: "uppercase",
  },
  orb: {
    position: "absolute",
    width: SCREEN_WIDTH * 0.7,
    height: SCREEN_WIDTH * 0.7,
    borderRadius: SCREEN_WIDTH,
  },
  orbTop: {
    top: -SCREEN_WIDTH * 0.28,
    alignSelf: "center",
  },
  orbBottom: {
    bottom: -SCREEN_WIDTH * 0.32,
    right: -SCREEN_WIDTH * 0.2,
  },
});
