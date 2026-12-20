import { useCallback, useMemo, useState } from "react";
import { Image, StatusBar, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/AppText";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import {
  ScreenShell,
  SCREEN_BOTTOM_PADDING,
} from "@/components/layout/ScreenShell";
import { BackPill } from "@/components/ui/BackPill";
import { PressableScale } from "@/components/ui/PressableScale";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  GlassTokens,
  Radius,
  Type,
  glassRuleHairline,
  glassRuleStrong,
} from "@/theme/design-tokens";
import { useContentLanguage } from "@/context/language-context";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useTranslation } from "@/hooks/useTranslation";
import { haptics } from "@/lib/haptics";
import { getChapterDescription, getChapterTitle } from "@/lib/chapter-content";
import { getVerseMeaning } from "@/lib/verse-content";
import { getChapterById } from "@/data/chapters/chapter-details";
import { CHAPTER_IMAGES } from "@/constants/chapter-images";
import { ROUTES } from "@/constants/routes";
import { getRouteParam } from "@/lib/route-params";
import { CHAPTER_VERSE_COUNTS } from "@/constants/chapter-verse-counts";
import { getCoveredVerseCount } from "@/lib/verse-progress";
import { pickTargetVerse } from "@/lib/chapter-target";
import { normalizeProse } from "@/lib/prose";

const CHARIOT = require("../../assets/images/journey-chariot.png");
const HERO_HEIGHT = 286;
const BAR_HEIGHT = 29;
const CHARIOT_WIDTH = 32;
const CHARIOT_HEIGHT = 24;
const CHARIOT_OUTLINE = "#4A3206";
const OUTLINE_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

export default function ChapterDetailScreen() {
  const { chapterId } = useLocalSearchParams<{ chapterId: string }>();
  const { colors, isGlass, isDark } = useAppTheme();
  const { language } = useContentLanguage();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const chapter = getChapterById(getRouteParam(chapterId));
  const [expanded, setExpanded] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const [pastHero, setPastHero] = useState(false);
  const scrollY = useSharedValue(0);
  const pastHeroFlag = useSharedValue(0);
  const topBarRevealStart = insets.top + HERO_HEIGHT - 24;
  const topBarRevealEnd = insets.top + HERO_HEIGHT + 36;

  const onScroll = useAnimatedScrollHandler((event) => {
    const y = event.contentOffset.y;
    scrollY.set(y);
    const past = y >= insets.top + HERO_HEIGHT - 8 ? 1 : 0;
    if (past !== pastHeroFlag.get()) {
      pastHeroFlag.set(past);
      scheduleOnRN(setPastHero, past === 1);
    }
  });

  const topBarStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      scrollY.get(),
      [topBarRevealStart, topBarRevealEnd],
      [0, 1],
      Extrapolation.CLAMP
    );
    return {
      opacity: progress,
      transform: [
        {
          translateY: interpolate(progress, [0, 1], [-58, 0]),
        },
      ],
    };
  });

  const inlineTitleStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      scrollY.get(),
      [topBarRevealStart - 70, topBarRevealStart - 6],
      [1, 0],
      Extrapolation.CLAMP
    );
    return {
      opacity: progress,
      transform: [
        { translateY: (1 - progress) * -10 },
        { scale: 0.98 + progress * 0.02 },
      ],
    };
  });

  const {
    isVerseRead,
    getLastVerseForChapter,
    isChapterComplete,
  } = useReadingProgress();

  const chapterTitle = chapter ? getChapterTitle(chapter.id, language) : "";
  const description = chapter
    ? normalizeProse(getChapterDescription(chapter, language))
    : "";

  const total = chapter
    ? CHAPTER_VERSE_COUNTS[chapter.id] ?? chapter.verses.length
    : 0;
  const readCount = useMemo(() => {
    if (!chapter) return 0;
    const readKeys = chapter.verses
      .filter((verse) => isVerseRead(chapter.id, verse.verse_number))
      .map((verse) => `${chapter.id}-${verse.verse_number}`);
    return getCoveredVerseCount(chapter.id, readKeys, total);
  }, [chapter, isVerseRead, total]);
  const progress = total > 0 ? Math.round((readCount / total) * 100) : 0;
  const complete = chapter ? isChapterComplete(chapter.id) : false;
  const accentGold = isDark ? colors.brandText : colors.brand;
  const chariotLeft =
    trackWidth > 0
      ? Math.max(
          0,
          Math.min(
            trackWidth - CHARIOT_WIDTH,
            (trackWidth * progress) / 100 - CHARIOT_WIDTH / 2
          )
        )
      : 0;

  const resumeVerseId = chapter ? getLastVerseForChapter(chapter.id) : null;
  const targetVerse = useMemo(
    () =>
      chapter
        ? pickTargetVerse(
            chapter.id,
            chapter.verses,
            resumeVerseId,
            (verseNumber) => isVerseRead(chapter.id, verseNumber)
          )
        : null,
    [chapter, isVerseRead, resumeVerseId]
  );

  const openTarget = useCallback(() => {
    if (!chapter || !targetVerse) return;
    haptics.light();
    router.push(ROUTES.verse(`${chapter.id}-${targetVerse.verse_number}`));
  }, [chapter, router, targetVerse]);

  if (!chapter) {
    return (
      <ScreenShell showTopBar={false}>
        <View style={styles.notFound}>
          <BackPill />
          <Text style={[styles.notFoundText, { color: colors.textMuted }]}>
            {t("chapter.notFound")}
          </Text>
        </View>
      </ScreenShell>
    );
  }

  const hero = CHAPTER_IMAGES[chapter.id];

  const renderHeader = () => (
    <>
      <View
        style={[
          styles.heroBleed,
          { height: HERO_HEIGHT + insets.top, marginTop: -insets.top },
        ]}
      >
        <Image source={hero} style={styles.heroImage} resizeMode="cover" />
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0.42)", "rgba(0,0,0,0)"]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.heroTopScrim}
        />
        <View
          style={[
            styles.heroControls,
            { top: insets.top + 10 },
          ]}
        >
          <PressableScale
            onPress={() => {
              haptics.light();
              if (router.canGoBack()) router.back();
              else router.replace(ROUTES.home);
            }}
            pressedScale={0.92}
            style={styles.heroBack}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
          >
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" accessible={false} />
          </PressableScale>
        </View>
      </View>

      <View
        style={[
          styles.chapterSheet,
          { backgroundColor: isGlass ? colors.background : colors.surface },
        ]}
      >
        <Animated.View style={inlineTitleStyle}>
          <View
            style={[
              styles.chapterPill,
              {
                backgroundColor: isGlass
                  ? GlassTokens.surfaceSoft
                  : colors.surface,
                borderColor: isGlass ? glassRuleStrong : colors.outline + "33",
              },
            ]}
          >
            <Text style={[styles.chapterPillText, { color: colors.brandText }]}>
              {t("common.chapterN", { chapter: chapter.id })}
            </Text>
          </View>
          <Text
            accessibilityRole="header"
            style={[
              styles.chapterHeading,
              { color: isDark ? colors.brandText : colors.text },
            ]}
          >
            {chapterTitle}
          </Text>
        </Animated.View>

        <Text
          numberOfLines={expanded ? undefined : 4}
          style={[
            styles.description,
            { color: colors.text },
          ]}
        >
          {description}
        </Text>

        <PressableScale
          onPress={() => {
            haptics.selection();
            setExpanded((value) => !value);
          }}
          style={[
            styles.expand,
            {
              borderColor: isGlass ? glassRuleStrong : colors.outline + "55",
            },
          ]}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          aria-expanded={expanded}
          accessibilityLabel={
            expanded
              ? t("chapter.collapseDescA11y")
              : t("chapter.expandDescA11y")
          }
        >
          <Text style={[styles.expandText, { color: colors.text }]}>
            {expanded ? t("chapter.showLess") : t("chapter.readFullContext")}
          </Text>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            color={colors.text}
            accessible={false}
          />
        </PressableScale>

        <View
          style={[
            styles.progressCard,
            {
              backgroundColor: isGlass ? GlassTokens.surfaceSoft : colors.surface,
              borderColor: isGlass ? GlassTokens.border : colors.outline + "55",
            },
          ]}
        >
          <View style={styles.progressTop}>
            <Text style={[styles.progressLabel, { color: colors.text }]}>
              {complete
                ? t("chapter.complete")
                : t("chapter.versesRead", { covered: readCount, total })}
            </Text>
            <Text style={[styles.progressLabel, { color: colors.brandText }]}>
              {progress}%
            </Text>
          </View>
          <View style={styles.progressRow}>
            <View style={styles.trackButton}>
              <View style={styles.barWrap}>
                <View
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: 100, now: progress }}
                  onLayout={(event) =>
                    setTrackWidth(event.nativeEvent.layout.width)
                  }
                  style={[
                    styles.track,
                    {
                      backgroundColor: isGlass
                        ? glassRuleHairline
                        : colors.outline + "3D",
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.fill,
                      { backgroundColor: accentGold, width: `${progress}%` },
                    ]}
                  />
                  <LinearGradient
                    pointerEvents="none"
                    colors={["rgba(30, 20, 4, 0)", "rgba(30, 20, 4, 0.22)"]}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={styles.tubeShade}
                  />
                  <LinearGradient
                    pointerEvents="none"
                    colors={[
                      "rgba(255, 244, 210, 0.48)",
                      "rgba(255, 244, 210, 0.10)",
                    ]}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={styles.tubeHighlight}
                  />
                </View>
                <View
                  pointerEvents="none"
                  style={[styles.chariotWrap, { left: chariotLeft }]}
                >
                  {OUTLINE_OFFSETS.map(([dx, dy], index) => (
                    <Image
                      key={index}
                      source={CHARIOT}
                      style={[
                        styles.chariot,
                        {
                          tintColor: CHARIOT_OUTLINE,
                          transform: [{ translateX: dx }, { translateY: dy }],
                        },
                      ]}
                      resizeMode="contain"
                      accessible={false}
                    />
                  ))}
                  <Image
                    source={CHARIOT}
                    style={[styles.chariot, { tintColor: "#FFFFFF" }]}
                    resizeMode="contain"
                    accessible={false}
                  />
                </View>
              </View>
            </View>
            <PressableScale
              onPress={openTarget}
              disabled={!targetVerse}
              style={[
                styles.playButton,
                {
                  backgroundColor: accentGold,
                  borderColor: accentGold,
                  opacity: targetVerse ? 1 : 0.35,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                targetVerse
                  ? `${t("chapter.continue")} ${chapter.id}.${targetVerse.verse_number}`
                  : t("chapter.passagesRead", {
                      covered: readCount,
                      total,
                    })
              }
            >
              <Ionicons
                name="play"
                size={18}
                color={colors.onPrimary}
                style={{ marginLeft: 2 }}
                accessible={false}
              />
            </PressableScale>
          </View>
        </View>
      </View>
    </>
  );

  return (
    <ScreenShell showTopBar={false}>
      <StatusBar
        barStyle={
          isDark ? "light-content" : pastHero ? "dark-content" : "light-content"
        }
      />
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.topBar,
          {
            backgroundColor: isGlass ? colors.background : colors.surface,
            borderBottomColor: isGlass
              ? glassRuleStrong
              : colors.outline + "33",
          },
          topBarStyle,
        ]}
      >
        <View style={styles.topBarRow}>
          <PressableScale
            onPress={() => {
              haptics.light();
              if (router.canGoBack()) router.back();
              else router.replace(ROUTES.home);
            }}
            pressedScale={0.92}
            style={[
              styles.topBarBack,
              {
                backgroundColor: isGlass
                  ? GlassTokens.surfaceSoft
                  : colors.surface,
                borderColor: isGlass
                  ? glassRuleStrong
                  : colors.outline + "44",
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={colors.text}
              accessible={false}
            />
          </PressableScale>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[
              styles.topBarTitle,
              { color: isDark ? colors.brandText : colors.text },
            ]}
          >
            {chapterTitle}
          </Text>
        </View>
      </Animated.View>
      <Animated.FlatList
        data={chapter.verses}
        keyExtractor={(verse) => verse.verse_number}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + SCREEN_BOTTOM_PADDING },
        ]}
        ListHeaderComponent={renderHeader}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        renderItem={({ item: verse }) => {
          const read = isVerseRead(chapter.id, verse.verse_number);
          const isNext =
            !read && targetVerse?.verse_number === verse.verse_number;
          return (
            <PressableScale
              onPress={() => {
                haptics.light();
                router.push(ROUTES.verse(`${chapter.id}-${verse.verse_number}`));
              }}
              style={[
                styles.verseRow,
                {
                  borderBottomColor: isGlass
                    ? glassRuleHairline
                    : colors.outline + "47",
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${chapter.id}.${verse.verse_number}, ${
                read
                  ? t("home.readToday")
                  : isNext
                    ? t("chapter.continue")
                    : t("chapter.openVerse")
              }`}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={[
                  styles.verseNumeral,
                  {
                    color: colors.brandText,
                    fontWeight: "600",
                  },
                ]}
              >
                {verse.verse_number}
              </Text>
              <Text
                numberOfLines={2}
                style={[
                  styles.versePreview,
                  { color: colors.text },
                ]}
              >
                {getVerseMeaning(verse, language)}
              </Text>
              <View style={styles.verseAction}>
                {read ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={17}
                    color={colors.success}
                    accessible={false}
                  />
                ) : isNext ? (
                  <Text
                    style={[styles.continueText, { color: colors.streakFlame }]}
                  >
                    {t("chapter.continue")}
                  </Text>
                ) : (
                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={colors.brandText}
                    accessible={false}
                  />
                )}
              </View>
            </PressableScale>
          );
        }}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 22,
    paddingTop: 0,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarRow: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 22,
  },
  topBarBack: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarTitle: {
    flex: 1,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
    textAlign: "left",
  },
  notFound: {
    padding: 24,
    gap: 16,
  },
  notFoundText: {
    ...Type.body,
  },
  heroBleed: {
    marginHorizontal: -22,
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroTopScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },
  heroControls: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroBack: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(20, 18, 16, 0.36)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255, 255, 255, 0.32)",
  },
  chapterSheet: {
    marginHorizontal: -22,
    marginTop: -26,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 0,
  },
  chapterPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chapterPillText: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: "700",
  },
  chapterHeading: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    marginTop: 8,
    marginBottom: 6,
  },
  description: {
    fontSize: 14.5,
    lineHeight: 24,
    marginTop: 0,
    marginBottom: 8,
  },
  expand: {
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.full,
    marginBottom: 8,
  },
  expandText: {
    fontSize: 12,
    fontWeight: "700",
  },
  cta: {
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 8,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: "700",
  },
  progressCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    padding: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  trackButton: {
    flex: 1,
    borderRadius: 999,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  progressTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 7,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  barWrap: {
    position: "relative",
    justifyContent: "center",
  },
  chariotWrap: {
    position: "absolute",
    top: (BAR_HEIGHT - CHARIOT_HEIGHT) / 2,
    width: CHARIOT_WIDTH,
    height: CHARIOT_HEIGHT,
  },
  chariot: {
    position: "absolute",
    width: CHARIOT_WIDTH,
    height: CHARIOT_HEIGHT,
  },
  track: {
    height: BAR_HEIGHT,
    borderRadius: 999,
    overflow: "hidden",
    justifyContent: "center",
  },
  fill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 999,
  },
  tubeShade: {
    position: "absolute",
    left: 5,
    right: 5,
    bottom: 1,
    height: 14,
    borderRadius: 999,
  },
  tubeHighlight: {
    position: "absolute",
    left: 7,
    right: 7,
    top: 2.5,
    height: 10,
    borderRadius: 999,
  },

  verseRow: {
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  verseNumeral: {
    width: 44,
    flexShrink: 0,
    fontSize: 14,
    fontWeight: "600",
    paddingTop: 2,
  },
  versePreview: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  continueText: {
    fontSize: 12,
    fontWeight: "700",
    paddingTop: 2,
  },
  verseAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 0,
    paddingTop: 2,
  },
});
