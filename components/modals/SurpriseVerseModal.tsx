import { useCallback, useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { Text } from "@/components/ui/AppText";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  FadeIn,
  FadeInDown,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import { PressableScale } from "@/components/ui/PressableScale";
import { haptics } from "@/lib/haptics";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useContentLanguage } from "@/context/language-context";
import { useTranslation } from "@/hooks/useTranslation";
import { Spring } from "@/theme/motion";
import {
  GlassTokens,
  Radius,
  Scrim,
  Type,
} from "@/theme/design-tokens";
import { VERSE_SEQUENCES } from "@/constants/verse-sequences";
import { CHAPTER_IMAGES } from "@/constants/chapter-images";
import { CHAPTER_SUMMARIES, getChapterName } from "@/constants/chapter-summaries";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface SurpriseVerseModalProps {
  visible: boolean;
  onComplete: (chapterId: number, verseId: string) => void;
  onClose: () => void;
}

const chapters = CHAPTER_SUMMARIES.map((c) => ({
  id: c.id,
  verses: c.verses,
  names: c.names,
}));

// Shuffling card: chapter image + verse number with a calm settle on reveal.
const ShuffleCard: React.FC<{
  chapter: number;
  verse: string;
  isActive: boolean;
  isFinal: boolean;
}> = ({ chapter, verse, isActive, isFinal }) => {
  const { colors, isDark } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.94);
  const translateY = useSharedValue(20);

  const chapterData = chapters[chapter - 1];

  useEffect(() => {
    if (reducedMotion) {
      opacity.set(1);
      scale.set(1);
      translateY.set(0);
      return;
    }

    if (isActive) {
      opacity.set(withTiming(1, { duration: 100 }));
      scale.set(
        withSequence(
          withTiming(1.02, { duration: 70 }),
          withTiming(0.995, { duration: 70 }),
          withTiming(1, { duration: 70 })
        )
      );
      translateY.set(withSpring(0, Spring.gentle));
    } else if (isFinal) {
      opacity.set(withTiming(1, { duration: 260 }));
      scale.set(withSpring(1, Spring.gentle));
      translateY.set(withSpring(0, Spring.gentle));
    } else {
      opacity.set(withTiming(0.35, { duration: 100 }));
      scale.set(withTiming(0.92, { duration: 100 }));
    }
    // Shared values are stable references; only the flags drive this animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, isFinal, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }, { translateY: translateY.get() }],
  }));

  return (
    <Animated.View
      style={[
        styles.card,
        {
          borderColor: isFinal ? colors.primary : colors.outline + "55",
          shadowColor: isFinal ? colors.primary : "#000",
        },
        animatedStyle,
      ]}
    >
      <View style={styles.imageContainer}>
        <Image
          source={CHAPTER_IMAGES[chapter]}
          style={styles.chapterImage}
          resizeMode="cover"
        />
        <LinearGradient
          colors={[
            "transparent",
            isDark ? "rgba(0,0,0,0.7)" : "rgba(0,0,0,0.5)",
            isDark ? "rgba(0,0,0,0.95)" : "rgba(0,0,0,0.85)",
          ]}
          style={styles.imageGradient}
        />
      </View>

      <View style={styles.cardContent}>
        <View style={[styles.chapterBadge, { backgroundColor: colors.brandText }]}>
          <Text style={[styles.chapterBadgeText, { color: colors.onPrimary }]}>
            {t("common.chapterN", { chapter })}
          </Text>
        </View>

        <View style={styles.verseSection}>
          <Text style={styles.verseLabel}>{t("common.verse")}</Text>
          <Text style={styles.verseNumber}>{verse}</Text>
        </View>

        {isFinal && chapterData && (
          <Animated.View
            entering={FadeIn.duration(260)}
            style={styles.chapterNameContainer}
          >
            <Text
              style={[
                styles.chapterName,
                { fontWeight: "700" },
              ]}
              numberOfLines={1}
            >
              {getChapterName(chapterData, language)}
            </Text>
            {chapterData.names.en && language !== "en" ? (
              <Text style={styles.chapterNameEnglish} numberOfLines={1}>
                {chapterData.names.en}
              </Text>
            ) : null}
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
};

// Flat list of every valid verse entry for uniform random selection.
const ALL_VERSES: { chapter: number; verse: string }[] = [];
Object.entries(VERSE_SEQUENCES).forEach(([chapterId, verses]) => {
  verses.forEach((verse) => {
    ALL_VERSES.push({ chapter: parseInt(chapterId), verse });
  });
});

const SurpriseVerseModal: React.FC<SurpriseVerseModalProps> = ({
  visible,
  onComplete,
  onClose,
}) => {
  const { colors, isGlass } = useAppTheme();
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(visible);
  const [isShuffling, setIsShuffling] = useState(false);
  const [currentDisplay, setCurrentDisplay] = useState({ chapter: 1, verse: "1" });
  const [finalSelection, setFinalSelection] = useState<{
    chapter: number;
    verse: string;
  } | null>(null);
  const intervalIdsRef = useRef<ReturnType<typeof setInterval>[]>([]);

  const backdropOpacity = useSharedValue(0);
  const containerScale = useSharedValue(0.94);

  const generateRandomVerse = useCallback(() => {
    const randomIndex = Math.floor(Math.random() * ALL_VERSES.length);
    return ALL_VERSES[randomIndex];
  }, []);

  const clearAllIntervals = useCallback(() => {
    intervalIdsRef.current.forEach((id) => clearInterval(id));
    intervalIdsRef.current = [];
  }, []);

  const startShuffle = useCallback(() => {
    clearAllIntervals();
    haptics.medium();

    // Reduce Motion: reveal immediately instead of cycling verses.
    if (reducedMotion) {
      const final = generateRandomVerse();
      setCurrentDisplay(final);
      setFinalSelection(final);
      setIsShuffling(false);
      haptics.success();
      return;
    }

    setIsShuffling(true);
    setFinalSelection(null);

    let shuffleCount = 0;
    const maxShuffles = 12;
    const shuffleInterval = setInterval(() => {
      setCurrentDisplay(generateRandomVerse());
      shuffleCount++;

      if (shuffleCount >= maxShuffles) {
        clearInterval(shuffleInterval);
        intervalIdsRef.current = intervalIdsRef.current.filter(
          (id) => id !== shuffleInterval
        );

        let slowCount = 0;
        const slowShuffles = 4;
        const slowInterval = setInterval(() => {
          setCurrentDisplay(generateRandomVerse());
          slowCount++;

          if (slowCount >= slowShuffles) {
            clearInterval(slowInterval);
            intervalIdsRef.current = intervalIdsRef.current.filter(
              (id) => id !== slowInterval
            );

            const final = generateRandomVerse();
            setCurrentDisplay(final);
            setFinalSelection(final);
            setIsShuffling(false);
            haptics.success();
          }
        }, 180);
        intervalIdsRef.current.push(slowInterval);
      }
    }, 80);
    intervalIdsRef.current.push(shuffleInterval);
  }, [generateRandomVerse, clearAllIntervals, reducedMotion]);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      if (reducedMotion) {
        backdropOpacity.set(1);
        containerScale.set(1);
      } else {
        backdropOpacity.set(withTiming(1, { duration: 240 }));
        containerScale.set(withSpring(1, Spring.gentle));
      }
      const startTimer = setTimeout(startShuffle, 300);
      return () => {
        clearTimeout(startTimer);
        clearAllIntervals();
      };
    } else {
      clearAllIntervals();
      setFinalSelection(null);
      if (reducedMotion) {
        backdropOpacity.set(0);
        containerScale.set(1);
        setRendered(false);
      } else {
        backdropOpacity.set(withTiming(0, { duration: 200 }));
        containerScale.set(withTiming(0.94, { duration: 200 }));
        const timer = setTimeout(() => setRendered(false), 220);
        return () => clearTimeout(timer);
      }
    }
    // Shared values are stable references.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, startShuffle, clearAllIntervals, reducedMotion]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.get(),
  }));

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: containerScale.get() }],
  }));

  if (!visible && !rendered) return null;

  return (
    <Modal
      transparent
      visible={rendered}
      onRequestClose={onClose}
      animationType="none"
      statusBarTranslucent
    >
      <View
        style={styles.overlay}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <Animated.View
          style={[styles.backdrop, { backgroundColor: Scrim.strong }, backdropStyle]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.container,
            {
              backgroundColor: isGlass ? GlassTokens.raised : colors.surface,
              borderColor: isGlass ? GlassTokens.borderStrong : colors.outline + "47",
            },
            containerStyle,
          ]}
        >
          <View style={styles.header}>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: colors.text, fontWeight: "700" },
              ]}
            >
              {isShuffling
                ? t("surprise.discovering")
                : finalSelection
                  ? t("surprise.selection")
                  : t("surprise.shuffle")}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {isShuffling
                ? t("surprise.guiding")
                : finalSelection
                  ? t("surprise.revealed")
                  : ""}
            </Text>
          </View>

          <View style={styles.cardContainer}>
            <ShuffleCard
              chapter={currentDisplay.chapter}
              verse={currentDisplay.verse}
              isActive={isShuffling}
              isFinal={!!finalSelection}
            />
          </View>

          <View style={styles.actions}>
            {finalSelection ? (
              <Animated.View entering={FadeInDown.duration(220)}>
                <PressableScale
                  onPress={() =>
                    onComplete(finalSelection.chapter, finalSelection.verse)
                  }
                  style={[styles.goButton, { backgroundColor: colors.brandText }]}
                  accessibilityLabel={t("surprise.openA11y")}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="book-outline"
                    size={20}
                    color={colors.onPrimary}
                    accessible={false}
                  />
                  <Text style={[styles.goButtonText, { color: colors.onPrimary }]}>
                    {t("surprise.openVerse")}
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={18}
                    color={colors.onPrimary}
                    accessible={false}
                  />
                </PressableScale>
              </Animated.View>
            ) : (
              <View style={styles.shufflingIndicator}>
                {[0, 1, 2].map((i) => (
                  <View
                    key={i}
                    style={[
                      styles.dot,
                      {
                        backgroundColor: colors.brandText,
                        opacity: 1 - i * 0.25,
                      },
                    ]}
                  />
                ))}
              </View>
            )}
          </View>

          {finalSelection && (
            <Animated.View entering={FadeIn.duration(240)}>
              <PressableScale
                onPress={startShuffle}
                style={[
                  styles.shuffleAgain,
                  {
                    borderColor: isGlass
                      ? GlassTokens.borderStrong
                      : colors.outline + "55",
                    backgroundColor: isGlass
                      ? GlassTokens.surfaceSoft
                      : colors.surface,
                  },
                ]}
                accessibilityLabel={t("surprise.tryAnotherA11y")}
                accessibilityRole="button"
              >
                <Ionicons
                  name="shuffle"
                  size={18}
                  color={colors.brandText}
                  accessible={false}
                />
                <Text style={[styles.shuffleAgainText, { color: colors.text }]}>
                  {t("surprise.tryAnother")}
                </Text>
              </PressableScale>
            </Animated.View>
          )}

          <PressableScale
            style={[
              styles.closeButton,
              {
                backgroundColor: colors.surface,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: colors.outline + "55",
              },
            ]}
            onPress={onClose}
            accessibilityLabel={t("surprise.closeA11y")}
            accessibilityRole="button"
          >
            <Ionicons
              name="close"
              size={22}
              color={colors.text}
              accessible={false}
            />
          </PressableScale>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  container: {
    width: SCREEN_WIDTH * 0.9,
    maxWidth: 360,
    alignItems: "center",
    paddingVertical: 26,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: {
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    ...Type.heading,
    fontSize: 23,
    lineHeight: 29,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    marginTop: 6,
    textAlign: "center",
    fontStyle: "italic",
  },
  cardContainer: {
    alignItems: "center",
    justifyContent: "center",
    height: 310,
    width: "100%",
    position: "relative",
  },
  card: {
    width: SCREEN_WIDTH * 0.72,
    maxWidth: 290,
    height: 280,
    borderRadius: Radius.md,
    borderWidth: 2,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 12,
  },
  imageContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  chapterImage: {
    width: "100%",
    height: "100%",
  },
  imageGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "72%",
  },
  cardContent: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between",
  },
  chapterBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  chapterBadgeText: {
    ...Type.label,
    fontSize: 13,
  },
  verseSection: {
    alignItems: "center",
    marginTop: "auto",
    marginBottom: 8,
  },
  verseLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.78)",
    textTransform: "uppercase",
  },
  verseNumber: {
    fontSize: 56,
    fontWeight: "800",
    color: "#FFFFFF",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  chapterNameContainer: {
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.25)",
  },
  chapterName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  chapterNameEnglish: {
    fontSize: 12,
    fontWeight: "400",
    color: "rgba(255,255,255,0.78)",
    marginTop: 2,
    textAlign: "center",
  },
  actions: {
    marginTop: 18,
    minHeight: 54,
    justifyContent: "center",
  },
  goButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: Radius.sm,
    gap: 9,
  },
  goButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
  shufflingIndicator: {
    flexDirection: "row",
    gap: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  shuffleAgain: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    minHeight: 44,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  shuffleAgainText: {
    fontSize: 14,
    fontWeight: "700",
  },
  closeButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
});

export default SurpriseVerseModal;
