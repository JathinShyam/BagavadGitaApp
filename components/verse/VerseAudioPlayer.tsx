import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { PressableScale } from "@/components/ui/PressableScale";
import { useAudioQueue } from "@/context/audio-queue-context";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { formatAudioClock } from "@/lib/audio-queue";
import { GlassTokens, glassRuleStrong } from "@/theme/design-tokens";

const DEFAULT_DURATION_MS = 26_000;
const THUMB_SIZE = 13;
const TOUCH_HEIGHT = 40;

/**
 * Pill-shaped verse audio player: circular play/pause on the left, a draggable
 * progress track with thumb, and "current / total" time on the right.
 */
export function VerseAudioPlayer({ verseId }: { verseId: string }) {
  const { colors, isGlass } = useAppTheme();
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const {
    currentVerseId,
    playing,
    progressMs,
    durationMs,
    playVerse,
    toggle,
    seekTo,
  } = useAudioQueue();

  const active = currentVerseId === verseId;
  const isPlaying = active && playing;
  const totalMs = active && durationMs > 0 ? durationMs : DEFAULT_DURATION_MS;
  const progress =
    active && durationMs > 0
      ? Math.min(1, Math.max(0, progressMs / durationMs))
      : 0;
  const currentLabel = formatAudioClock(active ? progressMs : 0);
  const totalLabel = formatAudioClock(totalMs);

  const progressSV = useSharedValue(0);
  const draggingSV = useSharedValue(0);
  const trackWidthSV = useSharedValue(0);
  const durationSV = useSharedValue(totalMs);
  const draggingRef = useRef(false);

  useEffect(() => {
    durationSV.set(totalMs);
  }, [durationSV, totalMs]);

  useEffect(() => {
    if (draggingSV.get()) return;
    if (reducedMotion) {
      progressSV.set(progress);
    } else {
      progressSV.set(
        withTiming(progress, { duration: 320, easing: Easing.linear })
      );
    }
  }, [draggingSV, progress, progressSV, reducedMotion]);

  const setRatioFromX = (fingerX: number) => {
    "worklet";
    const trackWidth = trackWidthSV.get();
    if (trackWidth <= 0) return;
    const x = fingerX - THUMB_SIZE / 2;
    const ratio = Math.min(1, Math.max(0, x / trackWidth));
    progressSV.set(ratio);
  };

  const commitSeek = (ms: number) => {
    draggingRef.current = false;
    haptics.light();
    seekTo(ms);
  };

  const seekPan = usePanGesture({
    activeOffsetX: [-4, 4],
    failOffsetY: [-14, 14],
    shouldCancelWhenOutside: true,
    onActivate: (event) => {
      "worklet";
      if (trackWidthSV.get() <= 0) return;
      draggingSV.set(1);
      setRatioFromX(event.x);
    },
    onUpdate: (event) => {
      "worklet";
      if (!draggingSV.get()) return;
      setRatioFromX(event.x);
    },
    onDeactivate: () => {
      "worklet";
      if (!draggingSV.get()) return;
      draggingSV.set(0);
      const total = durationSV.get() || DEFAULT_DURATION_MS;
      scheduleOnRN(commitSeek, progressSV.get() * total);
    },
    onFinalize: () => {
      "worklet";
      if (draggingSV.get()) {
        draggingSV.set(0);
        const total = durationSV.get() || DEFAULT_DURATION_MS;
        scheduleOnRN(commitSeek, progressSV.get() * total);
      }
    },
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(1, Math.max(0, progressSV.get())) * 100}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => {
    const ratio = Math.min(1, Math.max(0, progressSV.get()));
    const travel = Math.max(0, trackWidthSV.get());
    return { transform: [{ translateX: ratio * travel }] };
  });

  const borderColor = isGlass ? glassRuleStrong : colors.brandText;
  const trackColor = isGlass ? "rgba(255,255,255,0.5)" : colors.outline + "3D";
  const fillColor = colors.brandText;

  return (
    <View
      style={[
        styles.pill,
        {
          borderColor,
          backgroundColor: isGlass ? GlassTokens.surfaceSoft : colors.raised,
        },
      ]}
    >
      <PressableScale
        onPress={() => {
          haptics.light();
          if (active) toggle();
          else playVerse(verseId);
        }}
        pressedScale={0.94}
        style={[styles.playButton, { backgroundColor: colors.brandText }]}
        accessibilityRole="button"
        accessibilityLabel={
          isPlaying ? t("audio.pauseA11y") : t("audio.playA11y")
        }
      >
        <Ionicons
          name={isPlaying ? "pause" : "play"}
          size={18}
          color={colors.onPrimary}
          accessible={false}
        />
      </PressableScale>

      <GestureDetector gesture={seekPan}>
        <View
          style={styles.trackTouch}
          onLayout={(event) => {
            trackWidthSV.set(
              Math.max(0, event.nativeEvent.layout.width - THUMB_SIZE)
            );
          }}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t("audio.progressA11y")}
          accessibilityValue={{
            min: 0,
            max: Math.round(totalMs),
            now: Math.round(active ? progressMs : 0),
            text: `${currentLabel} / ${totalLabel}`,
          }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(event) => {
            const step = 5000;
            const current = active ? progressMs : 0;
            const delta =
              event.nativeEvent.actionName === "increment" ? step : -step;
            const next = Math.min(totalMs, Math.max(0, current + delta));
            haptics.selection();
            seekTo(next);
          }}
        >
          <View
            pointerEvents="none"
            style={[
              styles.audioTrack,
              { backgroundColor: trackColor, marginHorizontal: THUMB_SIZE / 2 },
            ]}
          >
            <Animated.View
              style={[
                styles.audioFill,
                { backgroundColor: fillColor },
                fillStyle,
              ]}
            />
          </View>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.audioThumb,
              { backgroundColor: fillColor, borderColor: colors.raised },
              thumbStyle,
            ]}
          />
        </View>
      </GestureDetector>

      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.25}
        style={[styles.time, { color: colors.text }]}
      >
        {currentLabel} / {totalLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    minHeight: 56,
    paddingLeft: 7,
    paddingRight: 14,
    paddingVertical: 7,
    marginTop: 11,
    marginBottom: 13,
    borderRadius: 999,
    borderWidth: 1.35,
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  trackTouch: {
    flex: 1,
    height: TOUCH_HEIGHT,
    justifyContent: "center",
  },
  audioTrack: {
    height: 3.6,
    borderRadius: 999,
    position: "relative",
  },
  audioFill: {
    position: "absolute",
    left: 0,
    top: 0,
    height: "100%",
    borderRadius: 999,
  },
  audioThumb: {
    position: "absolute",
    left: 0,
    top: (TOUCH_HEIGHT - THUMB_SIZE) / 2,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 0,
  },
  time: {
    minWidth: 70,
    textAlign: "right",
    fontSize: 11.5,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});

export default VerseAudioPlayer;
